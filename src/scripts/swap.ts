// Changes page around the board instead of lifting the board out and putting it back.
// Astro's own swap does the latter, which makes the browser lay out and paint every card again mid-move.
import { swapFunctions } from 'astro:transitions/client';

document.addEventListener('astro:before-swap', (event) => {
  event.swap = () => {
    const incoming = event.newDocument;
    swapFunctions.deselectScripts(incoming);
    swapFunctions.swapRootAttributes(incoming);
    swapFunctions.swapHeadElements(incoming);
    const restoreFocus = swapFunctions.saveFocus();
    const around = (body: HTMLElement) => [...body.childNodes].filter((node) => (node as Element).id !== 'home');
    around(document.body).forEach((node) => node.remove());
    document.body.append(...around(incoming.body));
    restoreFocus();
  };
});
