import { fetchAdminPhotos } from "@/lib/admin/data";
import { hasServiceRole } from "@/lib/supabase-server";
import {
  GALLERY_CATEGORIES,
  PHOTO_CATEGORY_LABELS,
  PHOTO_LOCALES,
  PHOTO_LOCALE_LABELS,
  PHOTO_MAX_BYTES,
  PHOTO_MIME_TYPES,
  type AdminPhoto,
} from "@/lib/photos";
import {
  PhotosManager,
  type PhotoGroup,
  type PhotosConfig,
} from "@/components/admin/PhotosManager";
import { DataNotice, PageHeading, Panel } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const GALLERY_HINTS: Record<(typeof GALLERY_CATEGORIES)[number], string> = {
  vehicle: "Pictures of the cars. A few of them also appear on the homepage.",
  landmarks: "Vienna landmarks with the car in frame.",
  guests: "Guests on tour. Only show faces with written permission.",
  city: "City views, no car needed.",
};

function group(
  key: string,
  title: string,
  hint: string,
  photos: AdminPhoto[],
  category: PhotoGroup["category"] = null,
): PhotoGroup {
  return { key, title, hint, category, photos };
}

export default async function AdminPhotosPage() {
  const photos = await fetchAdminPhotos();
  const bySurface = (surface: AdminPhoto["surface"]) =>
    photos.data.filter((photo) => photo.surface === surface);

  const gallery = bySurface("gallery");

  const groups: PhotoGroup[] = [
    group(
      "hero",
      "Homepage",
      "The big picture at the top. Until you upload one, the green car on the Graben at night is shown. Choose a photo where the whole car is visible.",
      bySurface("hero"),
    ),
    ...GALLERY_CATEGORIES.map((category) =>
      group(
        `gallery-${category}`,
        `Gallery: ${PHOTO_CATEGORY_LABELS[category]}`,
        GALLERY_HINTS[category],
        gallery.filter((photo) => photo.category === category),
        category,
      ),
    ),
    group(
      "about",
      "About page",
      "The picture beside the founder’s note, and the one beside the text about the cars.",
      bySurface("about"),
    ),
    group("tours", "Tours page", "A route map, if you have one. Without it, nothing is shown.", bySurface("tours")),
    group(
      "social",
      "Shared links",
      "Shown when someone sends the website on WhatsApp or Facebook. Without it, the homepage picture is used.",
      bySurface("social"),
    ),
  ];

  const config: PhotosConfig = {
    maxBytes: PHOTO_MAX_BYTES,
    mimeTypes: [...PHOTO_MIME_TYPES],
    locales: [...PHOTO_LOCALES],
    localeLabels: PHOTO_LOCALE_LABELS,
    liveLocales: ["en", "de", "es", "tr"],
    categories: GALLERY_CATEGORIES.map((value) => ({
      value,
      label: PHOTO_CATEGORY_LABELS[value],
    })),
  };

  return (
    <>
      <PageHeading
        title="Photos"
        description="Every picture on the website. Upload your own, swap them, or hide them."
      />

      <DataNotice source={photos.source} error={photos.error} />

      <div className="mb-5">
        <Panel title="How this works" >
          <ul className="space-y-1.5">
            <li>
              <strong className="font-semibold text-coach">Replace the big homepage picture:</strong> upload a
              wide photo under Homepage, at least 2000 pixels across.
            </li>
            <li>
              <strong className="font-semibold text-coach">Remove</strong> deletes your photo. If the site came
              with a picture for that spot, it comes back. Otherwise the spot stays empty and guests don’t notice.
            </li>
            <li>
              <strong className="font-semibold text-coach">Hide</strong> takes a photo off the website and keeps
              it here.
            </li>
            <li>
              <strong className="font-semibold text-coach">Guests in the picture?</strong> Ask them for written
              permission first.
            </li>
            {!hasServiceRole() && photos.source === "live" ? (
              <li className="font-semibold text-amber-800">
                Uploads may fail: SUPABASE_SERVICE_ROLE_KEY is missing in Cloudflare.
              </li>
            ) : null}
          </ul>
        </Panel>
      </div>

      <PhotosManager groups={groups} config={config} readOnly={photos.source === "demo"} />
    </>
  );
}
