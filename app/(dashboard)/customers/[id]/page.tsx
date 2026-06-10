import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { CustomerDetailView } from "@/components/customers/customer-manager";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";
import { getCustomerDetail } from "@/lib/actions/customers";
import { ForbiddenError, NotFoundError } from "@/lib/errors";

type CustomerDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function CustomerDetailPage({ params }: CustomerDetailPageProps) {
  const user = await getSessionUser();
  const { id } = await params;

  if (!user) {
    redirect("/login");
  }

  try {
    const customer = await getCustomerDetail(id);

    return (
      <>
        <AppHeader title="客户详情" description={customer.name} />
        <div className="px-4 sm:px-6">
          <Link href="/customers">
            <Button variant="outline" size="sm" type="button">
              返回列表
            </Button>
          </Link>
        </div>
        <CustomerDetailView
          customer={customer}
          systemRole={user.systemRole}
          userId={user.id}
        />
      </>
    );
  } catch (error) {
    if (error instanceof ForbiddenError) {
      redirect("/");
    }
    if (error instanceof NotFoundError) {
      redirect("/customers");
    }
    throw error;
  }
}
