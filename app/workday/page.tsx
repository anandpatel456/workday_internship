// app/workday/page.tsx
import JobsClient from "./JobsClient";

export const dynamic = "force-dynamic";

export default function Page() {
  return <JobsClient />;
}
