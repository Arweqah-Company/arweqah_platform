/** Prints one part of the page: the node is copied into a hidden frame together with the page's style sheets (built as nodes, never as an HTML string) and the frame's own print window opens. */
export function printNode(node: HTMLElement): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.className = 'fixed size-0 border-0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) return frame.remove();
  doc.documentElement.dir = document.documentElement.dir;
  doc.documentElement.lang = document.documentElement.lang;
  doc.documentElement.className = document.documentElement.className;
  for (const sheet of document.head.querySelectorAll('link[rel="stylesheet"], style')) doc.head.appendChild(doc.importNode(sheet, true));
  doc.body.appendChild(doc.importNode(node, true));
  const finish = () => window.setTimeout(() => frame.remove(), 1000);
  win.addEventListener('afterprint', finish);
  window.setTimeout(() => win.print(), 300);
}
