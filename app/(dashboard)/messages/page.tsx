import { getLoginTodos } from "@/lib/actions/todos";
import { MessageCenter } from "@/components/messages/message-center";
import { AppHeader } from "@/components/app-header";

export default async function MessagesPage() {
  const todos = await getLoginTodos();
  return (
    <>
      <AppHeader title="消息中心" description="查看和处理您的待办事项与系统通知" />
      <MessageCenter todos={todos} />
    </>
  );
}
