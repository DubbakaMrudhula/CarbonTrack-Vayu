/**
 * Prevents React 18 reconciliation crashes (NotFoundError on removeChild / insertBefore)
 * when browser translation engines wrap text nodes inside <font> elements.
 */
export function installTranslateDomGuard() {
  if (typeof window === 'undefined' || typeof Node !== 'function' || !Node.prototype) {
    return;
  }
  if (window.__vayuTranslateGuardInstalled) {
    return;
  }
  window.__vayuTranslateGuardInstalled = true;

  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function guardedRemoveChild(child) {
    if (child && child.parentNode !== this) {
      return child;
    }
    return originalRemoveChild.apply(this, arguments);
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function guardedInsertBefore(newNode, referenceNode) {
    if (referenceNode && referenceNode.parentNode !== this) {
      return newNode;
    }
    return originalInsertBefore.apply(this, arguments);
  };
}
