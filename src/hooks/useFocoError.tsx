import {
  ComponentRef,
  createContext,
  ReactNode,
  RefObject,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AccessibilityInfo, findNodeHandle, Platform, ScrollView } from "react-native";

// Al enviar un formulario con errores, lleva el foco al primer campo con error (el de más
// arriba en pantalla), en vez de abrir un aviso que tape los mensajes de cada campo.
//
// Uso:
//   const [foco, refScroll] = useFocoError();   (refScroll va al ScrollView del formulario)
//   <FocoErrorProvider valor={foco}> ...campos... </FocoErrorProvider>
//   al validar con errores: setErrores(nuevos); foco.enfocarPrimero();
//
// Cada campo con error (CampoTexto, Desplegable, CasillaAutorizacion o un bloque con
// useRegistroError) se registra solo. Un campo de texto recibe el foco; un selector, chips o
// casilla recibe el foco de su contenedor (se desplaza hasta él) y el lector de pantalla
// anuncia su mensaje.

// En la web es el elemento del DOM; en el celular, la instancia nativa del componente
type Nodo = {
  focus?: (opciones?: { preventScroll?: boolean }) => void;
  isFocused?: () => boolean;
  measureInWindow?: (cb: (x: number, y: number) => void) => void;
  measureLayout?: (relativo: unknown, ok: (x: number, y: number) => void, falla?: () => void) => void;
};

type Registro = { nodo: Nodo; mensaje: string };

type RefScroll = RefObject<ComponentRef<typeof ScrollView> | null>;

export type FocoError = {
  registrar: (id: object, registro: Registro | null) => void;
  enfocarPrimero: () => void;
};

const ContextoFocoError = createContext<FocoError | null>(null);

export function FocoErrorProvider({ valor, children }: { valor: FocoError; children: ReactNode }) {
  return <ContextoFocoError value={valor}>{children}</ContextoFocoError>;
}

// Registra el nodo de un campo mientras tiene error. Fuera de un FocoErrorProvider no hace nada.
export function useRegistroError(ref: RefObject<unknown>, error: string | null | undefined) {
  const foco = use(ContextoFocoError);
  // Identidad estable del campo en el registro
  const [id] = useState(() => ({}));
  useLayoutEffect(() => {
    if (!foco) return;
    const nodo = ref.current as Nodo | null;
    foco.registrar(id, error && nodo ? { nodo, mensaje: error } : null);
    return () => foco.registrar(id, null);
  }, [foco, id, ref, error]);
}

const esTexto = (nodo: Nodo) =>
  Platform.OS === "web"
    ? ["INPUT", "TEXTAREA", "SELECT"].includes((nodo as unknown as HTMLElement).tagName)
    : typeof nodo.isFocused === "function";

const enfocarWeb = (nodo: Nodo) => {
  const elemento = nodo as unknown as HTMLElement;
  // Un bloque que no es tocable igual puede recibir el foco (sin entrar al orden del Tab)
  if (elemento.tabIndex < 0 && !elemento.hasAttribute("tabindex")) elemento.setAttribute("tabindex", "-1");
  // Sin desplazamiento suave: respeta "reducir movimiento" y no se ve un salto largo animado
  elemento.scrollIntoView({ block: "center" });
  elemento.focus({ preventScroll: true });
};

const enfocarNativo = (
  nodo: Nodo,
  mensaje: string,
  scroll: ComponentRef<typeof ScrollView> | null,
) => {
  if (esTexto(nodo)) {
    nodo.focus?.();
    return;
  }
  const interno = scroll?.getInnerViewRef?.();
  if (scroll && interno && nodo.measureLayout) {
    nodo.measureLayout(interno, (_x, y) => scroll.scrollTo({ y: Math.max(0, y - 24), animated: false }));
  }
  const handle = findNodeHandle(nodo as never);
  if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
  AccessibilityInfo.announceForAccessibility(mensaje);
};

// Ordena los registros como aparecen en pantalla: arriba primero, luego de izquierda a derecha
const ordenar = async (registros: Registro[]): Promise<Registro[]> => {
  if (Platform.OS === "web") {
    const visibles = registros.filter((r) => {
      const el = r.nodo as unknown as HTMLElement;
      return el.isConnected && el.getClientRects().length > 0;
    });
    return visibles.sort((a, b) => {
      const pos = (a.nodo as unknown as Node).compareDocumentPosition(b.nodo as unknown as Node);
      return pos & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
  }
  const medidos = await Promise.all(
    registros.map(
      (r) =>
        new Promise<{ r: Registro; x: number; y: number }>((resolve) => {
          if (!r.nodo.measureInWindow) resolve({ r, x: 0, y: 0 });
          else r.nodo.measureInWindow((x, y) => resolve({ r, x, y }));
        }),
    ),
  );
  return medidos.sort((a, b) => a.y - b.y || a.x - b.x).map((m) => m.r);
};

// Devuelve el registro y la referencia al área con scroll del formulario: en el celular permite
// desplazarse hasta un selector o casilla con error (los campos de texto se desplazan solos al
// recibir el foco). refScrollPantalla: la pantalla ya tiene una referencia a su scroll.
export function useFocoError(refScrollPantalla?: RefScroll): [FocoError, RefScroll] {
  const registros = useRef(new Map<object, Registro>());
  const refPropia = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const refScroll = refScrollPantalla ?? refPropia;
  // Cada pedido se atiende después de pintar los errores nuevos (y un posible cambio de paso)
  const [pedido, setPedido] = useState(0);

  const registrar = useCallback((id: object, registro: Registro | null) => {
    if (registro) registros.current.set(id, registro);
    else registros.current.delete(id);
  }, []);

  const enfocarPrimero = useCallback(() => setPedido((n) => n + 1), []);

  useEffect(() => {
    if (pedido === 0) return;
    let vigente = true;
    // Un cuadro después: los efectos de la pantalla (ej. volver arriba al cambiar de paso) ya corrieron
    const cuadro = requestAnimationFrame(async () => {
      const [primero] = await ordenar([...registros.current.values()]);
      if (!vigente || !primero) return;
      if (Platform.OS === "web") enfocarWeb(primero.nodo);
      else enfocarNativo(primero.nodo, primero.mensaje, refScroll.current);
    });
    return () => {
      vigente = false;
      cancelAnimationFrame(cuadro);
    };
  }, [pedido, refScroll]);

  const foco = useMemo(() => ({ registrar, enfocarPrimero }), [registrar, enfocarPrimero]);
  return [foco, refScroll];
}
