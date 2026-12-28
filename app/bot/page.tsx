import type { Metadata } from "next";
import Chat from "./Chat";
export const metadata: Metadata = {
  title: "Ask CampusFix | Campus help",
  description:
    "Find the right campus team, file a report or check on a repair.",
};
export default async function BotPage({
  searchParams,
}: { searchParams: Promise<{ topic?: string | string[] }> }) {
  const { topic } = await searchParams;
  const key = Array.isArray(topic) ? topic[0] : topic;
  return <Chat key={key} topicKey={key} />;
}
