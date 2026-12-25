import { fetchTestimonials } from "@/lib/admin/data";
import { TestimonialsManager } from "@/components/admin/TestimonialsManager";
import { DataNotice, PageHeading } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminTestimonialsPage() {
  const testimonials = await fetchTestimonials();

  return (
    <>
      <PageHeading
        title="Reviews"
        description="Published reviews appear on the homepage, featured ones first. Reviews marked “Example” were invented for the first version of the site. Guests never see them, so you can delete them."
      />

      <DataNotice source={testimonials.source} error={testimonials.error} />

      <TestimonialsManager
        testimonials={testimonials.data}
        readOnly={testimonials.source === "demo"}
      />
    </>
  );
}
