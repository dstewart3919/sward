import { createFileRoute } from "@tanstack/react-router";
import { FieldChrome } from "@/components/field-chrome";
import { MeadowStage } from "@/components/meadow-stage";

export const Route = createFileRoute("/")({
  ssr: false,
  component: Home,
});

function Home() {
  return (
    <main className="relative h-dvh overflow-hidden bg-bg text-fg">
      <MeadowStage />
      <FieldChrome />
    </main>
  );
}
