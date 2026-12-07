import CaseExplorer from "@/components/CaseExplorer";

export default function Page() {
  return <CaseExplorer defaultMock={process.env.NEXT_PUBLIC_DEFAULT_MOCK_MODE !== "false"} />;
}
