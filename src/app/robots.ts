import type { MetadataRoute } from 'next';
import { absoluteUrl, isIndexableDeployment } from '../seo/site';

/**
 * Production: everything is crawlable except the JSON API and account pages. No AI crawler is singled out, so the
 * site's default (allow) applies to all of them; change that here if you decide otherwise.
 * Preview deployments: nothing is crawled.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isIndexableDeployment()) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    // Accounts: the admin dashboard, sign-in callback and invitation links are not for crawlers.
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin', '/auth/', '/invite/'] },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
