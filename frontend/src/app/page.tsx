export default function Home() {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  return (
    <main className="mx-auto max-w-2xl space-y-3 px-6 py-12">
      <h1 className="text-2xl font-semibold">Insight Log</h1>
      <p>Next.js가 실행 중입니다.</p>
      <p>
        백엔드 주소 <code>{apiBaseUrl || "NEXT_PUBLIC_API_BASE_URL 미설정"}</code>
      </p>
    </main>
  );
}
