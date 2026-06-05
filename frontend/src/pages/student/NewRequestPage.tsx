import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

interface FormCard {
  key: string
  titleKey: string
  descKey: string
  to: string
  icon: React.ReactNode
}

const DocumentIcon = (
  <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z" />
  </svg>
)

const ArrowsIcon = (
  <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
  </svg>
)

const AcademicIcon = (
  <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 3.741-3.342" />
  </svg>
)

export default function NewRequestPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const cards: FormCard[] = [
    {
      key: 'add_drop',
      titleKey: 'forms.title_add_drop',
      descKey: 'form_types.add_drop',
      to: '/student/new/add-drop',
      icon: ArrowsIcon,
    },
    {
      key: 'change_major',
      titleKey: 'forms.title_change_major',
      descKey: 'form_types.change_major',
      to: '/student/new/change-major',
      icon: AcademicIcon,
    },
    {
      key: 'incomplete_grade',
      titleKey: 'forms.title_incomplete_grade',
      descKey: 'form_types.incomplete_grade',
      to: '/student/new/incomplete-grade',
      icon: DocumentIcon,
    },
  ]

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">{t('forms.select_type')}</h1>
      <p className="text-sm text-gray-500 mb-8">{t('forms.select_type_hint')}</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {cards.map((card) => (
          <button
            key={card.key}
            onClick={() => navigate(card.to)}
            className="group flex flex-col items-center gap-4 rounded-2xl border-2 border-gray-200
                       bg-white p-6 text-center shadow-sm hover:border-indigo-400 hover:shadow-md
                       transition-all duration-150 active:scale-[0.98]"
          >
            <span className="inline-flex items-center justify-center h-14 w-14 rounded-xl
                             bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100 transition-colors">
              {card.icon}
            </span>
            <span className="font-semibold text-gray-800 text-sm leading-snug">
              {t(card.titleKey)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
