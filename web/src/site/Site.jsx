// The frame of every public page: the bar on top, the page, the footer, and the words a search page shows.
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../lib/lang.jsx';
import { TopBar, usePages } from '../Tabs.jsx';
import { Logo } from '../ui.jsx';
import LoginMenu, { FarmerSide } from './LoginMenu.jsx';
import './site.css';

export default function Site({ title, about, children }) {
  const { t } = useLang();
  useEffect(() => {
    const meta = document.querySelector('meta[name="description"]'),
      old = [document.title, meta?.content];
    document.title = title;
    meta?.setAttribute('content', about);
    return () => {
      document.title = old[0];
      meta?.setAttribute('content', old[1]);
    };
  }, [title, about]);
  const pages = usePages();
  return (
    <FarmerSide>
      <div className="site">
        <a className="skip" href="#main">
          {t('Skip to the content', 'थेट मजकुराकडे जा')}
        </a>
        <TopBar>
          <LoginMenu />
        </TopBar>
        <main id="main" tabIndex="-1">
          {children}
        </main>
        <footer className="site-foot">
          <div>
            <Logo small />
            <p>{t('Student prototype. Made-up people and parcels.', 'विद्यार्थी प्रकल्प. काल्पनिक व्यक्ती आणि शेते.')}</p>
          </div>
          <nav aria-label={t('More', 'आणखी', 'और')}>
            {pages.map(([to, name]) => (
              <Link key={to} to={to}>
                {name}
              </Link>
            ))}
            <Link to="/privacy">{t('Privacy', 'गोपनीयता')}</Link>
          </nav>
          <small>
            {t(
              'Satellite pictures: contains modified Copernicus Sentinel data 2025, processed by Microsoft Planetary Computer.',
              'उपग्रह चित्रे: बदललेला Copernicus Sentinel डेटा 2025, Microsoft Planetary Computer द्वारे प्रक्रिया केलेला.',
              'उपग्रह तस्वीरें: बदला हुआ Copernicus Sentinel डेटा 2025, Microsoft Planetary Computer से तैयार।',
            )}
          </small>
        </footer>
      </div>
    </FarmerSide>
  );
}
