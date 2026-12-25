import { fetchResolvedTours } from "@/lib/admin/data";
import { TOURS } from "@/lib/tours";
import { TourSettingsManager } from "@/components/admin/TourSettingsManager";
import { DataNotice, PageHeading } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminToursPage() {
  const tours = await fetchResolvedTours();

  return (
    <>
      <PageHeading
        title="Tours and prices"
        description="Changes reach the website within five minutes. Bookings already made keep the price the guest agreed to."
      />
      <DataNotice source={tours.source} error={tours.error} />
      <TourSettingsManager tours={tours.data} defaults={[...TOURS]} readOnly={tours.source === "demo"} />
    </>
  );
}
