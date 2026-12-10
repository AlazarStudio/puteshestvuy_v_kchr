import { useSearchParams } from 'react-router-dom';
import PromotionsList from './PromotionsList';
import PartnerTypesTab from '../partner-types/PartnerTypesTab';
import styles from '../admin.module.css';

// Раздел «Акции» из двух вкладок: список акций и справочник типов партнёров.
// Типы нужны только акциям, поэтому отдельной строки в боковом меню у них нет.
const TABS = [
  { id: 'list', label: 'Акции' },
  { id: 'types', label: 'Типы партнёров' },
];

const parseTab = (value) => (value === 'types' ? 'types' : 'list');

export default function PromotionsSectionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTab(searchParams.get('tab'));

  const handleTabChange = (tabId) => {
    const nextParams = new URLSearchParams(searchParams);
    if (tabId === 'list') {
      nextParams.delete('tab');
    } else {
      nextParams.set('tab', tabId);
    }
    // Номер страницы списка к другой вкладке не относится
    nextParams.delete('page');
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.pageTabs} role="tablist" aria-label="Раздел акций">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`${styles.pageTab} ${activeTab === tab.id ? styles.pageTabActive : ''}`}
            onClick={() => handleTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'types' ? (
        <div className={styles.tabScrollPanel} role="tabpanel" aria-label="Типы партнёров">
          <PartnerTypesTab />
        </div>
      ) : (
        <PromotionsList />
      )}
    </div>
  );
}
