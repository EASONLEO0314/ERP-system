import { AppHeader } from "@/components/app-header";
import { DictionaryManager } from "@/components/settings/dictionary-manager";
import { getDictionaryData } from "@/lib/actions/dictionaries";
import { getSessionUser } from "@/lib/auth";
import { SystemRole } from "@prisma/client";
import { redirect } from "next/navigation";

export default async function DictionariesPage() {
  const user = await getSessionUser();
  if (!user || user.systemRole !== SystemRole.SUPER_ADMIN) {
    redirect("/");
  }

  const data = await getDictionaryData();

  return (
    <>
      <AppHeader title="字典管理" description="维护职级、工作状态、项目角色与项目分类" />
      <DictionaryManager data={data} />
    </>
  );
}
