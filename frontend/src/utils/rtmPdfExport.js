import { buildStandaloneRtmHtml } from './documentHtmlGenerator';

/**
 * Triggers instant browser printing / Save as PDF for the RTM Matrix in Landscape A4,
 * rendering the exact layout shown in the formal specification report.
 */
export const printRtmPdf = async ({ project = {}, projectBlocks = {}, docMeta = {} } = {}) => {
  const html = buildStandaloneRtmHtml({ project, projectBlocks, docMeta });

  try {
    const printIframe = document.createElement('iframe');
    printIframe.style.position = 'fixed';
    printIframe.style.right = '0';
    printIframe.style.bottom = '0';
    printIframe.style.width = '0';
    printIframe.style.height = '0';
    printIframe.style.border = '0';
    document.body.appendChild(printIframe);

    const pri = printIframe.contentWindow || printIframe.contentDocument;
    const pdoc = printIframe.contentDocument || printIframe.contentWindow.document;

    pdoc.open();
    pdoc.write(html);
    pdoc.close();

    // Allow browser layout engine to paint landscape tables & fonts
    await new Promise(r => setTimeout(r, 400));
    pri.focus();
    pri.print();

    setTimeout(() => {
      if (document.body.contains(printIframe)) {
        document.body.removeChild(printIframe);
      }
    }, 3000);
  } catch (err) {
    console.warn('Iframe print notice, falling back to new window:', err);
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      setTimeout(() => {
        win.focus();
        win.print();
      }, 500);
    }
  }
};
