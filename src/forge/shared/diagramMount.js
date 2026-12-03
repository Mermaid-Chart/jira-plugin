import { ensureSvgPixelDimensions, getSvgMarkupForPreview, sanitizeSvgRoot } from './svgImage.js';

/**
 * Decode + sanitize + mount steps for the full-screen viewer. The SVG branch is copied from
 * confluence-mermaid-chart-plugin-v2/shared/js/diagramMount.js. installSvgSanitizer(DOMPurify)
 * must have been called before createDiagramElement runs.
 */

/**
 * Mount SVG via image/svg+xml parser — HTML innerHTML mangles foreignObject
 * + nested label-icon SVGs (FA icons like fa:fa-car).
 */
function mountInlineSvg(svgMarkup) {
    const doc = new DOMParser().parseFromString(svgMarkup, 'image/svg+xml');
    if (doc.querySelector('parsererror')) {
        return null;
    }
    const root = doc.documentElement;
    if (!root || root.localName.toLowerCase() !== 'svg') {
        return null;
    }
    const safeRoot = sanitizeSvgRoot(root);
    if (!safeRoot) {
        return null;
    }
    return document.importNode(safeRoot, true);
}

/**
 * Build the diagram node for an SVG attachment.
 * @param {string} payload SVG markup
 * @returns {{ element: HTMLElement, svg: SVGSVGElement, img: null } | null}
 */
export function createDiagramElement(payload) {
    let svgMarkup = getSvgMarkupForPreview(payload);
    if (!svgMarkup) {
        return null;
    }
    svgMarkup = ensureSvgPixelDimensions(svgMarkup);
    const svg = mountInlineSvg(svgMarkup);
    if (!svg) {
        return null;
    }
    const vb = svg.viewBox?.baseVal;
    if (vb && vb.width > 0 && vb.height > 0) {
        svg.setAttribute('width', String(vb.width));
        svg.setAttribute('height', String(vb.height));
    }
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.setAttribute(
        'preserveAspectRatio',
        svg.getAttribute('preserveAspectRatio') || 'xMidYMid meet',
    );
    const wrap = document.createElement('div');
    wrap.className = 'svg-inline';
    wrap.appendChild(svg);
    return { element: wrap, svg, img: null };
}

/** Diagrams attached before the move to SVG are PNG: show them as an image until they are edited. */
export function createImageElement(src) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = 'Mermaid diagram';
    return { element: img, svg: null, img };
}
