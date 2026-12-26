import { useLayoutEffect, useRef, useState } from 'react';

// The size of an element in pixels, kept up to date. Null until it has been shown.
export function useElementSize() {
  const ref = useRef(null);
  const [size, setSize] = useState(null);

  useLayoutEffect(() => {
    const element = ref.current;
    function measure() {
      const { clientWidth: width, clientHeight: height } = element;
      // While hidden, keep the last size, so the list stays on the same page.
      if (width === 0 || height === 0) return;
      setSize((now) => (now?.width === width && now.height === height ? now : { width, height }));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, size];
}
