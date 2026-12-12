import { render } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { Renderer } from 'ogl';
import App from './App';
import Lightfall from './Lightfall';

vi.mock('ogl', () => {
  const fake = () => class { constructor() { this.gl = { canvas: document.createElement('canvas'), drawingBufferWidth: 1, drawingBufferHeight: 1 }; } setSize() {} render() {} destroy() {} remove() {} };
  return { Renderer: vi.fn(fake()), Program: fake(), Mesh: fake(), Triangle: fake() };
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('Lightfall background', () => {
  it('is created once: re-rendering the page does not rebuild the WebGL context', () => {
    const { rerender } = render(<App />);
    expect(Renderer).toHaveBeenCalledTimes(1);

    rerender(<App />);
    rerender(<App />);

    expect(Renderer).toHaveBeenCalledTimes(1);
  });

  it('keeps logical canvas size stable at high DPI when parent layout is automatic', () => {
    const OriginalResizeObserver = globalThis.ResizeObserver;
    let resize;
    globalThis.ResizeObserver = class {
      constructor(callback) { resize = callback; }
      observe() {}
      disconnect() {}
    };
    const measurements = [];
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
      const canvas = this.querySelector('canvas');
      const height = parseFloat(canvas?.style.height) || canvas?.height || 150;
      return { x: 0, y: 0, width: 400, height, top: 0, left: 0, right: 400, bottom: height };
    });
    Renderer.mockImplementationOnce(({ dpr }) => {
      const canvas = document.createElement('canvas');
      const gl = { canvas, drawingBufferWidth: 1, drawingBufferHeight: 1 };
      return {
        gl, dpr,
        setSize(width, height) {
          measurements.push(height);
          canvas.width = width * dpr;
          canvas.height = height * dpr;
          canvas.style.width = `${width}px`;
          canvas.style.height = `${height}px`;
          gl.drawingBufferWidth = canvas.width;
          gl.drawingBufferHeight = canvas.height;
        },
        render() {},
        destroy() {},
      };
    });
    try {
      const { container } = render(<Lightfall dpr={2} colors={['#fff']} />);
      resize(); resize(); resize();
      const canvas = container.querySelector('canvas');
      expect(measurements).toEqual([150, 150, 150, 150]);
      expect(canvas.height).toBe(300);
      expect(canvas.style.height).toBe('150px');
      expect(canvas.style.display).toBe('block');
    } finally {
      rectSpy.mockRestore();
      globalThis.ResizeObserver = OriginalResizeObserver;
    }
  });

  it('leaves the page working when WebGL is not available', () => {
    Renderer.mockImplementationOnce(() => { throw new TypeError("Cannot set properties of null (setting 'renderer')"); });

    expect(() => render(<Lightfall colors={['#fff']} backgroundColor="#000" />)).not.toThrow();
    expect(console.warn).toHaveBeenCalled();
  });
});
