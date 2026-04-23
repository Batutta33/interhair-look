import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { settingsApi, SiteSettings } from './api';

const DEFAULTS: SiteSettings = {
  'company.name':             'Interhair Look',
  'company.email':            'contato@interhairlook.com.br',
  'company.phone':            '(11) 9 9999-9999',
  'company.address':          'São Paulo, SP — Brasil',
  'company.hours':            'Seg – Sex, das 9h às 18h',
  'contact.whatsapp':         '5511999999999',
  'contact.whatsapp_message': 'Olá! Gostaria de saber mais sobre as próteses capilares Interhair Look.',
  'social.instagram':         '',
  'social.facebook':          '',
  'social.youtube':           '',
  'social.tiktok':            '',
  'social.linkedin':          '',
  'seo.title':                'Interhair Look — Próteses Capilares Premium',
  'seo.description':          'Próteses capilares de alta qualidade para devolver sua confiança e naturalidade.',
  'seo.keywords':             'prótese capilar, peruca, cabelo, naturalidade, São Paulo',
  'seo.og_image':             '',
  'map.embed_url':            'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d468069.4455736609!2d-46.9258577!3d-23.6821604!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x94ce448183a461d1%3A0x9ba94b08ff335bae!2sSão%20Paulo%2C%20SP!5e0!3m2!1spt-BR!2sbr!4v1713298000000!5m2!1spt-BR!2sbr',
  'smtp.host':      '',
  'smtp.port':      '587',
  'smtp.username':  '',
  'smtp.password':  '',
  'smtp.from_name': 'Interhair Look',
  'smtp.from_email':'no-reply@interhairlook.com.br',
  'smtp.encryption':'tls',
  'notify.enabled':  'false',
  'notify.email':    '',
  'notify.min_level':'error',
  'site.logo_url':   '',
  'site.favicon_url':'',
  'site.maintenance_mode':         'false',
  'site.maintenance_message':      'Estamos aprimorando nossa plataforma para oferecer uma experiência ainda melhor. Voltamos em breve!',
  'site.maintenance_end_time':     '',
  'site.maintenance_bypass_token': '',
  'site.site_status':              'online',
  'site.dev_message':              'Estamos construindo algo incrível. Novas funcionalidades chegando em breve!',
};

interface SettingsContextType {
  settings: SiteSettings;
  isLoaded: boolean;
  refresh: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType>({
  settings: DEFAULTS,
  isLoaded: false,
  refresh: async () => {},
});

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULTS);
  const [isLoaded, setIsLoaded] = useState(false);

  const refresh = async () => {
    try {
      const data = await settingsApi.get();
      setSettings({ ...DEFAULTS, ...data });
    } catch {
      // Use defaults on error
    } finally {
      setIsLoaded(true);
    }
  };

  useEffect(() => { refresh(); }, []);

  const base = typeof window !== 'undefined'
    ? (import.meta.env.BASE_URL?.replace(/\/$/, '') ?? '')
    : '';
  const toAssetUrl = (path: string) => (path.startsWith('http') ? path : `${base}${path}`);

  // Apply SEO meta tags dynamically
  useEffect(() => {
    if (!isLoaded) return;
    if (settings['seo.title'])       document.title = settings['seo.title'];
    setMeta('description', settings['seo.description']);
    setMeta('keywords',    settings['seo.keywords']);
    setOg('title',       settings['seo.title']);
    setOg('description', settings['seo.description']);
    if (settings['seo.og_image']) setOg('image', settings['seo.og_image']);
  }, [settings, isLoaded]);

  // Apply favicon dynamically
  useEffect(() => {
    if (!isLoaded) return;
    const faviconPath = settings['site.favicon_url'];
    if (!faviconPath) return;
    const href = toAssetUrl(faviconPath);
    const selectors = [
      'link[rel="icon"]',
      'link[rel="shortcut icon"]',
      'link[rel="apple-touch-icon"]',
    ];
    selectors.forEach(sel => {
      let el = document.querySelector<HTMLLinkElement>(sel);
      if (!el) {
        el = document.createElement('link');
        el.rel = sel.includes('apple') ? 'apple-touch-icon' : 'icon';
        document.head.appendChild(el);
      }
      el.href = href;
    });
  }, [settings['site.favicon_url'], isLoaded]);

  return (
    <SettingsContext.Provider value={{ settings, isLoaded, refresh }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}

/* helpers */
function setMeta(name: string, content: string) {
  if (!content) return;
  let el = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) { el = document.createElement('meta'); el.name = name; document.head.appendChild(el); }
  el.content = content;
}

function setOg(property: string, content: string) {
  if (!content) return;
  let el = document.querySelector<HTMLMetaElement>(`meta[property="og:${property}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute('property', `og:${property}`); document.head.appendChild(el); }
  el.content = content;
}
