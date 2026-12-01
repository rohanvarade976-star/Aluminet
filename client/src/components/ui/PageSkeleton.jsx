import PageContainer from './PageContainer';

// A placeholder shaped like a page (PageContainer + PageHeader + content), shown while a page is still loading.
// It sits inside the layout, so the sidebar and header never go away.
export default function PageSkeleton({ cards = 3 }) {
  return (
    <PageContainer className="!animate-none" aria-busy="true">
      <div className="page-header">
        <div className="skeleton h-8 w-56 rounded-lg" />
        <div className="skeleton h-4 w-80 max-w-full rounded mt-3" />
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: cards }, (_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}
      </div>
      <div className="skeleton h-64 rounded-2xl mt-4" />
    </PageContainer>
  );
}
