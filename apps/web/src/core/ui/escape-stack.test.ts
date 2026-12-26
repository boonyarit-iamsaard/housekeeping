import { describe, expect, it, vi } from "vitest";
import { createEscapeStack } from "./escape-stack.ts";

describe("createEscapeStack", () => {
  it("returns false when the stack is empty", () => {
    const stack = createEscapeStack();

    expect(stack.size()).toBe(0);
    expect(stack.handleEscape()).toBe(false);
  });

  it("invokes the registered handler on Escape and stops after cleanup", () => {
    const stack = createEscapeStack();
    const onEscape = vi.fn();

    const remove = stack.push(onEscape);
    expect(stack.size()).toBe(1);
    expect(stack.handleEscape()).toBe(true);
    expect(onEscape).toHaveBeenCalledTimes(1);

    remove();
    expect(stack.size()).toBe(0);
    expect(stack.handleEscape()).toBe(false);
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("invokes only the topmost layer and falls back to the next layer after removal", () => {
    const stack = createEscapeStack();
    const bottom = vi.fn();
    const middle = vi.fn();
    const top = vi.fn();

    stack.push(bottom);
    const removeMiddle = stack.push(middle);
    const removeTop = stack.push(top);

    expect(stack.handleEscape()).toBe(true);
    expect(top).toHaveBeenCalledTimes(1);
    expect(middle).not.toHaveBeenCalled();
    expect(bottom).not.toHaveBeenCalled();

    removeTop();
    expect(stack.handleEscape()).toBe(true);
    expect(middle).toHaveBeenCalledTimes(1);
    expect(bottom).not.toHaveBeenCalled();

    removeMiddle();
    expect(stack.handleEscape()).toBe(true);
    expect(bottom).toHaveBeenCalledTimes(1);
  });

  it("preserves order when removing a non-top layer and ignores duplicate cleanups", () => {
    const stack = createEscapeStack();
    const bottom = vi.fn();
    const middle = vi.fn();
    const top = vi.fn();

    stack.push(bottom);
    const removeMiddle = stack.push(middle);
    const removeTop = stack.push(top);

    removeMiddle();
    removeMiddle();
    expect(stack.size()).toBe(2);

    expect(stack.handleEscape()).toBe(true);
    expect(top).toHaveBeenCalledTimes(1);
    expect(middle).not.toHaveBeenCalled();

    removeTop();
    expect(stack.handleEscape()).toBe(true);
    expect(bottom).toHaveBeenCalledTimes(1);
    expect(middle).not.toHaveBeenCalled();
  });
});
