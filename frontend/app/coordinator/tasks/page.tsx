import type { Metadata } from "next";
import { TaskList } from "@/features/agency/tasks";

export const metadata: Metadata = { title: "Tasks and calls" };

export default function Page() {
  return <TaskList />;
}
