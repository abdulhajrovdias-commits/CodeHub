"use client";
export default function Print() {
  return (
    <button className="no-print" onClick={() => window.print()}>
      Печать / сохранить PDF
    </button>
  );
}
