import { useEffect, useRef } from "react";

interface EscapeLayer {
  id: symbol;
  onEscape: () => void;
}

export interface EscapeStack {
  push: (onEscape: () => void) => () => void;
  handleEscape: () => boolean;
  size: () => number;
}

export function createEscapeStack(): EscapeStack {
  const layers: EscapeLayer[] = [];

  return {
    push(onEscape) {
      const id = Symbol("escape-layer");
      layers.push({ id, onEscape });

      let removed = false;
      return () => {
        if (removed) {
          return;
        }
        removed = true;
        const index = layers.findIndex((layer) => layer.id === id);
        if (index !== -1) {
          layers.splice(index, 1);
        }
      };
    },
    handleEscape() {
      const top = layers.at(-1);
      if (!top) {
        return false;
      }
      top.onEscape();
      return true;
    },
    size() {
      return layers.length;
    },
  };
}

const defaultEscapeStack = createEscapeStack();
let listenerAttached = false;

function handleWindowKeyDown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented) {
    return;
  }
  if (defaultEscapeStack.handleEscape()) {
    event.preventDefault();
  }
}

function attachWindowListener(): void {
  if (listenerAttached || typeof window === "undefined") {
    return;
  }
  window.addEventListener("keydown", handleWindowKeyDown);
  listenerAttached = true;
}

function detachWindowListenerIfIdle(): void {
  if (!listenerAttached || defaultEscapeStack.size() > 0 || typeof window === "undefined") {
    return;
  }
  window.removeEventListener("keydown", handleWindowKeyDown);
  listenerAttached = false;
}

/**
 * Registers an active overlay on the shared Escape stack so pressing Escape
 * closes only the topmost layer.
 */
export function useEscapeLayer(active: boolean, onEscape: () => void): void {
  const onEscapeRef = useRef(onEscape);

  useEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useEffect(() => {
    if (!active) {
      return;
    }
    attachWindowListener();
    const remove = defaultEscapeStack.push(() => {
      onEscapeRef.current();
    });
    return () => {
      remove();
      detachWindowListenerIfIdle();
    };
  }, [active]);
}
