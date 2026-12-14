import { h, render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import htm from 'htm';
import { requestJira, view } from '@forge/bridge';

import '../../../public/css/general.css';
import '../../../public/css/editor.css';
import './layout.css';

import './fullscreen.css';

import { buildFrameUrl, interpretMessage, isMermaidOrigin } from './messages.js';
import { renderFullscreen } from './fullscreen.js';
import { loadDiagram } from '../shared/thumbnail.js';
import { RECONNECT_REQUEST } from '../shared/reconnect.js';
import { installSvgSanitizer } from '../shared/svgImage.js';
import DOMPurify from '../shared/vendor/dompurify/purify.es.mjs';

installSvgSanitizer(DOMPurify);

const html = htm.bind(h);

const close = () => view.close();

/** Title bar with a close button; Forge Custom UI modals have no close control of their own. */
function DialogHeader({ title }) {
  return html`
    <div class="dialog-header">
      <span class="dialog-title" title=${title}>${title}</span>
      <button class="dialog-close" type="button" aria-label="Close" title="Close" onClick=${close}>×</button>
    </div>
  `;
}

function Spinner({ text }) {
  return html`
    <div class="dialog-loading" role="status" aria-live="polite">
      <img src="./spinner.svg" alt="" />
      ${text && html`<span>${text}</span>`}
    </div>
  `;
}

/** Mermaid Chart select or edit page; a saved diagram closes the modal with it (replaces the Connect select/editor dialogs). */
function MermaidFrame({ mode, baseUrl, accessToken, image }) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const onMessage = (event) => {
      if (!isMermaidOrigin(event.origin, baseUrl)) {
        return;
      }
      const message = interpretMessage(event.data);
      if (message.type === 'save') {
        view.close({ chart: message.chart, replace: mode === 'edit' });
      } else if (message.type === 'back') {
        view.close();
      } else if (message.type === 'reconnect') {
        // The panel signs in again and reopens this dialog (see shared/reconnect.js).
        view.close(RECONNECT_REQUEST);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [mode, baseUrl]);

  const title = mode === 'edit' ? `Edit diagram${image?.title ? `: ${image.title}` : ''}` : 'Add diagram';

  return html`
    <div class="dialog-shell">
      <${DialogHeader} title=${title} />
      <div class="dialog-body">
        ${!loaded && html`<${Spinner} text="Loading Mermaid Chart..." />`}
        <iframe
          class="mermaid-frame"
          src=${buildFrameUrl(baseUrl, accessToken, mode, image)}
          name=""
          title="Mermaid Chart"
          onLoad=${() => setLoaded(true)}
        />
      </div>
    </div>
  `;
}

/**
 * Full-size diagram with zoom (replaces the Connect viewer dialog). Same viewer as the Confluence
 * zoom pop-up: it builds its own toolbar and close button, so it replaces the whole page.
 * The page shows its spinner until the diagram has downloaded.
 */
function showDiagram(image) {
  loadDiagram(image?.attachmentId, {
    requestJira,
    createObjectURL: (blob) => URL.createObjectURL(blob),
  })
    .catch(() => null)
    .then((diagram) => renderFullscreen({ title: image?.title, diagram }));
}

/** Short message, e.g. "Chart already added." (replaces the Connect alert dialog). */
function Alert({ message }) {
  return html`
    <div class="dialog-small">
      <p>${message}</p>
      <div class="dialog-actions">
        <button class="add-diagram-btn" onClick=${close}>Close</button>
      </div>
    </div>
  `;
}

function Dialog({ modal }) {
  switch (modal?.mode) {
    case 'select':
    case 'edit':
      return html`<${MermaidFrame} ...${modal} />`;
    case 'alert':
      return html`<${Alert} message=${modal.message} />`;
    default:
      return null;
  }
}

view.getContext().then((context) => {
  const modal = context?.extension?.modal;
  if (modal?.mode === 'view') {
    showDiagram(modal.image);
    return;
  }
  render(html`<${Dialog} modal=${modal} />`, document.getElementById('dialog-content'));
});
