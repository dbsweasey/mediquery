import type { Element, Root } from 'hast';
import rehypeStringify from 'rehype-stringify';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { SKIP, visit } from 'unist-util-visit';
import { linkCitations } from './citations';

// Builds the report email (HTML + plain text) from the saved markdown.
//
// Security: the markdown comes from the model, so treat it as untrusted.
// - remark-rehype drops raw HTML in markdown by default (allowDangerousHtml is
//   off), and rehype-stringify escapes all text, so no markup/script injection.
// - Links: only http(s)/mailto hrefs survive; anything else (javascript:, data:) is removed.
// - Images are stripped (no remote tracking pixels from model output).
// - Our own values (question, date, URL) are HTML-escaped before interpolation.
// (react-dom/server can't be used here: Next.js refuses to bundle it in app code.)

const BLUE = '#1d5fd1';
const TEXT = '#0f1f3d';
const MUTED = '#5b6b85';

const STYLES: Record<string, string> = {
  h1: `font-size:18px;margin:24px 0 8px;color:${TEXT};`,
  h2: `font-size:18px;margin:24px 0 8px;color:${TEXT};`,
  h3: `font-size:16px;margin:20px 0 8px;color:${TEXT};`,
  p: 'margin:0 0 12px;line-height:1.6;',
  ul: 'margin:0 0 12px;padding-left:20px;line-height:1.6;',
  ol: 'margin:0 0 12px;padding-left:20px;line-height:1.6;',
  li: 'margin:0 0 4px;',
  a: `color:${BLUE};text-decoration:none;`,
  blockquote: `margin:0 0 12px;padding-left:12px;border-left:3px solid #d6e2f3;color:${MUTED};`,
  code: 'font-family:monospace;font-size:13px;',
};

const SAFE_HREF = /^(https?:|mailto:)/i;

/** Inline styles (email clients ignore most <style>), safe links, no images. */
function emailSafe() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName === 'img' && parent && typeof index === 'number') {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
      if (node.tagName === 'a') {
        const href = typeof node.properties.href === 'string' ? node.properties.href : '';
        if (SAFE_HREF.test(href)) node.properties.href = href;
        else delete node.properties.href;
      }
      // Drop any class/id/etc. and apply our own inline style.
      const href = node.properties.href;
      node.properties = {};
      if (href !== undefined) node.properties.href = href;
      const style = STYLES[node.tagName];
      if (style) node.properties.style = style;
    });
  };
}

const processor = unified().use(remarkParse).use(remarkRehype).use(emailSafe).use(rehypeStringify);

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Strips control characters/newlines and caps length, for use in the subject line. */
function oneLine(text: string, max = 120) {
  const clean = text.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return clean.length > max ? clean.slice(0, max - 1) + '…' : clean;
}

export async function buildReportEmail(opts: { question: string; content: string; createdAt: Date; reportUrl?: string }) {
  const date = opts.createdAt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const reportHtml = String(await processor.process(linkCitations(opts.content)));
  const link =
    opts.reportUrl && SAFE_HREF.test(opts.reportUrl)
      ? `<p style="margin-top:24px"><a href="${escapeHtml(opts.reportUrl)}" style="color:${BLUE}">View this report in MediQuery</a></p>`
      : '';

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#ffffff">
<div style="font-family:Arial,Helvetica,sans-serif;color:${TEXT};font-size:15px;max-width:640px;margin:0 auto;padding:24px">
<!-- Logo built from a table cell + text (not an image), so it shows even when images are blocked. -->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:16px"><tr>
<td width="28" height="28" align="center" valign="middle" style="width:28px;height:28px;background:${BLUE};border-radius:6px;color:#ffffff;font-size:20px;font-weight:700;line-height:28px;font-family:Arial,Helvetica,sans-serif">+</td>
<td style="padding-left:8px;font-size:16px;font-weight:700;color:${TEXT};font-family:Arial,Helvetica,sans-serif">MediQuery</td>
</tr></table>
<div style="color:${BLUE};font-weight:700;font-size:13px;margin-bottom:4px;text-transform:uppercase;letter-spacing:0.04em">Research report</div>
<h1 style="font-size:22px;margin:0 0 4px">${escapeHtml(opts.question)}</h1>
<div style="color:${MUTED};font-size:13px;margin-bottom:16px">${escapeHtml(date)}</div>
${reportHtml}
${link}
<hr style="border:0;border-top:1px solid #d6e2f3;margin:24px 0 12px">
<div style="color:${MUTED};font-size:12px">You requested this email from MediQuery. This summary is for research purposes and is not medical advice.</div>
</div>
</body></html>`;

  return {
    subject: `MediQuery report: ${oneLine(opts.question)}`,
    html,
    text: `${opts.question}\n${date}\n\n${opts.content}${opts.reportUrl ? `\n\nView in MediQuery: ${opts.reportUrl}` : ''}\n`,
  };
}
