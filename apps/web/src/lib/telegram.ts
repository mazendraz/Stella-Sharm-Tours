export function telegram(locale: string, message = '') {
  if (locale !== 'en' && locale !== 'ru') return null;
  return (
    'https://t.me/+201008605904' +
    (message ? '?text=' + encodeURIComponent(message) : '')
  );
}
