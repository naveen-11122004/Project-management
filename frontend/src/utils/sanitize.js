import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
'p', 'br', 'strong', 'em', 'u', 's', 'code', 'pre',
'ul', 'ol', 'li', 'a', 'span', 'mark', 'h1', 'h2', 'h3',
'blockquote', 'img'];


const ALLOWED_ATTRS = [
'href', 'target', 'rel', 'style', 'class', 'src', 'alt', 'title'];


const ALLOWED_STYLES = {
  'color': [],
  'background-color': []
};

export function sanitizeHtml(dirty) {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ALLOWED_ATTRS,
    ALLOW_DATA_ATTR: false
  });
}

export function isEmptyHtml(html) {
  if (!html) return true;
  if (/<img\b/i.test(html)) return false;
  const stripped = html.
  replace(/<[^>]*>/g, '').
  replace(/&nbsp;/g, ' ').
  trim();
  return stripped.length === 0;
}