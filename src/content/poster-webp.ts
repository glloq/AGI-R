import { poster } from './poster-library';

/** Small copies of the posters in WebP, for the browsers without AVIF only: their list never weighs on the others. */
const files = import.meta.glob<string>('./images/small/poster-*.webp', { query: '?url', import: 'default', eager: true });
export const posterWebpUrl = (id: string) => {
  const found = poster(id);
  return found && files[`./images/small/${found.file}`];
};
