"use client";

import { Component, type ReactNode } from "react";

// three.js 場景崩潰（顯卡驅動、WebGL context 建不起來）時退回 2D 後備畫面，不讓整頁變白
export default class SceneErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("3D radar scene failed, showing 2D fallback:", error);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
