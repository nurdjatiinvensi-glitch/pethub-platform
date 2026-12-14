"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

import { getApiBaseUrl } from "../../../lib/api-url";

type DistributionStatus =
  "AVAILABLE" | "ACCEPTED" | "SUBMITTED" | "REJECTED" | "VERIFIED";

type Evidence = {
  id: string;
  imageUrl: string;
  latitude: number;
  longitude: number;
  capturedAt: string;
};

type Submission = {
  id: string;
  status: string;
  submittedAt: string;
  verifiedByName: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  evidence: Evidence[];
};

type DistributionEntry = {
  orderId: string;
  orderNumber: string;
  buyerName: string;
  itemName: string;
  quantity: number;
  totalAmount: string;
  distributionId: string | null;
  status: DistributionStatus;
  acceptedByName: string | null;
  acceptedAt: string | null;
  submission: Submission | null;
};

type CapturedPhoto = {
  blob: Blob;
  previewUrl: string;
  latitude: number;
  longitude: number;
  capturedAt: string;
};

function isEvidence(value: unknown): value is Evidence {
  if (!value || typeof value !== "object") return false;
  const photo = value as Record<string, unknown>;
  return (
    typeof photo.id === "string" &&
    typeof photo.imageUrl === "string" &&
    typeof photo.latitude === "number" &&
    typeof photo.longitude === "number" &&
    typeof photo.capturedAt === "string"
  );
}

function isSubmission(value: unknown): value is Submission {
  if (!value || typeof value !== "object") return false;
  const submission = value as Record<string, unknown>;
  return (
    typeof submission.id === "string" &&
    typeof submission.status === "string" &&
    typeof submission.submittedAt === "string" &&
    (submission.verifiedByName === null ||
      typeof submission.verifiedByName === "string") &&
    (submission.verifiedAt === null ||
      typeof submission.verifiedAt === "string") &&
    (submission.rejectionReason === null ||
      typeof submission.rejectionReason === "string") &&
    Array.isArray(submission.evidence) &&
    submission.evidence.every(isEvidence)
  );
}

function isDistributionEntry(value: unknown): value is DistributionEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.orderId === "string" &&
    typeof entry.orderNumber === "string" &&
    typeof entry.buyerName === "string" &&
    typeof entry.itemName === "string" &&
    typeof entry.quantity === "number" &&
    typeof entry.totalAmount === "string" &&
    (entry.distributionId === null ||
      typeof entry.distributionId === "string") &&
    (entry.status === "AVAILABLE" ||
      entry.status === "ACCEPTED" ||
      entry.status === "SUBMITTED" ||
      entry.status === "REJECTED" ||
      entry.status === "VERIFIED") &&
    (entry.acceptedByName === null ||
      typeof entry.acceptedByName === "string") &&
    (entry.acceptedAt === null || typeof entry.acceptedAt === "string") &&
    (entry.submission === null || isSubmission(entry.submission))
  );
}

function getErrorMessage(value: unknown) {
  if (!value || typeof value !== "object" || !("message" in value)) {
    return undefined;
  }
  const { message } = value;
  if (Array.isArray(message)) return message.join(", ");
  return typeof message === "string" ? message : undefined;
}

function getCurrentLocation() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Perangkat ini tidak menyediakan layanan lokasi."));
      return;
    }

    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 20_000,
    });
  });
}

function getLocationError(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) {
    return error instanceof Error ? error.message : "Lokasi GPS gagal diambil.";
  }
  const geolocationError = error as { code: number };
  if (geolocationError.code === 1) {
    return "Izin lokasi ditolak. Aktifkan izin lokasi untuk mengambil bukti.";
  }
  if (geolocationError.code === 2) {
    return "Lokasi GPS belum tersedia. Coba pindah ke area terbuka.";
  }
  return "Pengambilan lokasi GPS melewati batas waktu. Silakan coba lagi.";
}

const MIN_PHOTOS = 3;
const MAX_PHOTOS = 20;

const statusLabels: Record<DistributionStatus, string> = {
  AVAILABLE: "Menunggu penyalur",
  ACCEPTED: "Sedang disalurkan",
  SUBMITTED: "Menunggu verifikasi Admin",
  REJECTED: "Perlu dokumentasi ulang",
  VERIFIED: "Sudah diverifikasi",
};

export default function DistributionDashboard({
  role,
}: {
  role: "ADMIN" | "FEEDCARE_DISTRIBUTOR";
}) {
  const router = useRouter();
  const [entries, setEntries] = useState<DistributionEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [selectedDistributionId, setSelectedDistributionId] = useState("");
  const [cameraRequested, setCameraRequested] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [rejectionReasons, setRejectionReasons] = useState<
    Record<string, string>
  >({});
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photosRef = useRef<CapturedPhoto[]>([]);

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(`${getApiBaseUrl()}/feedcare/distributions`, {
        cache: "no-store",
        credentials: "include",
      });
      const result: unknown = await response.json().catch(() => null);
      if (response.status === 401) {
        router.replace("/admin-login");
        return;
      }
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result) ??
            `Gagal memuat pesanan penyaluran (${response.status}).`,
        );
      }
      if (!Array.isArray(result) || !result.every(isDistributionEntry)) {
        throw new Error("Format antrean penyaluran dari API tidak valid.");
      }
      setEntries(result);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Terjadi kesalahan saat memuat penyaluran.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    fetch(`${getApiBaseUrl()}/feedcare/distributions`, {
      cache: "no-store",
      credentials: "include",
    })
      .then(async (response) => {
        const result: unknown = await response.json().catch(() => null);
        if (response.status === 401) {
          router.replace("/admin-login");
          throw new Error("Sesi admin berakhir.");
        }
        if (!response.ok) {
          throw new Error(
            getErrorMessage(result) ??
              `Gagal memuat pesanan penyaluran (${response.status}).`,
          );
        }
        if (!Array.isArray(result) || !result.every(isDistributionEntry)) {
          throw new Error("Format antrean penyaluran dari API tidak valid.");
        }
        return result;
      })
      .then((result) => {
        if (active) setEntries(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Terjadi kesalahan saat memuat penyaluran.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!cameraRequested || !selectedDistributionId) return;
    let cancelled = false;
    let stream: MediaStream | null = null;

    if (typeof navigator.mediaDevices?.getUserMedia !== "function") return;

    void navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      })
      .then((cameraStream) => {
        if (cancelled) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = cameraStream;
        streamRef.current = cameraStream;
        if (videoRef.current) videoRef.current.srcObject = cameraStream;
        setCameraError("");
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            "Kamera tidak dapat dibuka. Berikan izin kamera lalu coba lagi.",
          );
        }
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
      if (streamRef.current === stream) streamRef.current = null;
    };
  }, [cameraRequested, selectedDistributionId]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      photosRef.current.forEach((photo) =>
        URL.revokeObjectURL(photo.previewUrl),
      );
    },
    [],
  );

  const available = entries.filter((entry) => entry.status === "AVAILABLE");
  const assigned = entries.filter(
    (entry) => entry.status === "ACCEPTED" || entry.status === "REJECTED",
  );
  const submitted = entries.filter((entry) => entry.status === "SUBMITTED");
  const verified = entries.filter((entry) => entry.status === "VERIFIED");
  const selectedEntry = entries.find(
    (entry) => entry.distributionId === selectedDistributionId,
  );

  async function acceptOrder(entry: DistributionEntry) {
    setBusyId(entry.orderId);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `${getApiBaseUrl()}/feedcare/distributions/orders/${encodeURIComponent(entry.orderId)}/accept`,
        { method: "POST", credentials: "include" },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result) ??
            `Gagal menerima tugas (${response.status}).`,
        );
      }
      if (
        !result ||
        typeof result !== "object" ||
        !("id" in result) ||
        typeof result.id !== "string"
      ) {
        throw new Error("Respons penerimaan tugas tidak valid.");
      }
      openCamera(result.id);
      setMessage(
        `Pesanan ${entry.orderNumber} diterima oleh akun penyalur Anda.`,
      );
      await loadEntries();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gagal menerima pesanan.",
      );
    } finally {
      setBusyId("");
    }
  }

  function openCamera(distributionId: string) {
    setSelectedDistributionId(distributionId);
    setCameraRequested(true);
    setCameraError(
      window.isSecureContext &&
        typeof navigator.mediaDevices?.getUserMedia === "function"
        ? ""
        : "Kamera tidak tersedia. Buka halaman melalui HTTPS atau localhost.",
    );
    setError("");
  }

  function closeCamera() {
    photos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    setPhotos([]);
    setCameraRequested(false);
    setSelectedDistributionId("");
    setCameraError("");
  }

  async function capturePhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || photos.length >= MAX_PHOTOS) {
      setCameraError(
        photos.length >= MAX_PHOTOS
          ? `Maksimal ${MAX_PHOTOS} foto dalam satu penyaluran.`
          : "Tunggu sampai tampilan kamera siap.",
      );
      return;
    }

    setIsCapturing(true);
    setCameraError("");
    try {
      const maxDimension = 1600;
      const scale = Math.min(
        1,
        maxDimension / Math.max(video.videoWidth, video.videoHeight),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Kamera gagal menyiapkan gambar.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82),
      );
      if (!blob) throw new Error("Foto gagal diambil dari kamera.");

      const position = await getCurrentLocation();
      const photo: CapturedPhoto = {
        blob,
        previewUrl: URL.createObjectURL(blob),
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        capturedAt: new Date().toISOString(),
      };
      setPhotos((current) => [...current, photo]);
    } catch (cause) {
      setCameraError(getLocationError(cause));
    } finally {
      setIsCapturing(false);
    }
  }

  function removePhoto(photoIndex: number) {
    setPhotos((current) => {
      const photo = current[photoIndex];
      if (photo) URL.revokeObjectURL(photo.previewUrl);
      return current.filter((_entry, index) => index !== photoIndex);
    });
  }

  async function submitEvidence() {
    if (!selectedEntry?.distributionId || photos.length < MIN_PHOTOS) {
      setCameraError(`Ambil minimal ${MIN_PHOTOS} foto dengan lokasi GPS.`);
      return;
    }

    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData();
      formData.append(
        "metadata",
        JSON.stringify(
          photos.map(({ latitude, longitude, capturedAt }) => ({
            latitude,
            longitude,
            capturedAt,
          })),
        ),
      );
      photos.forEach((photo, index) => {
        formData.append(
          "photos",
          new File([photo.blob], `penyaluran-${index + 1}.jpg`, {
            type: "image/jpeg",
          }),
        );
      });

      const response = await fetch(
        `${getApiBaseUrl()}/feedcare/distributions/${encodeURIComponent(selectedEntry.distributionId)}/submissions`,
        {
          method: "POST",
          credentials: "include",
          body: formData,
        },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result) ??
            `Gagal mengirim bukti penyaluran (${response.status}).`,
        );
      }

      closeCamera();
      setMessage(
        `Bukti ${selectedEntry.orderNumber} dikirim dan menunggu verifikasi Admin.`,
      );
      await loadEntries();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Terjadi kesalahan saat mengirim bukti penyaluran.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function review(
    entry: DistributionEntry,
    decision: "verify" | "reject",
  ) {
    const reason = rejectionReasons[entry.distributionId ?? ""]?.trim();
    if (decision === "reject" && !reason) {
      setError("Alasan penolakan bukti wajib diisi.");
      return;
    }
    const distributionId = entry.distributionId;
    if (!distributionId) return;

    setBusyId(distributionId);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `${getApiBaseUrl()}/feedcare/distributions/${encodeURIComponent(distributionId)}/${decision}`,
        {
          method: "PATCH",
          credentials: "include",
          ...(decision === "reject"
            ? {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reason }),
              }
            : {}),
        },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result) ??
            `Gagal ${decision === "verify" ? "memverifikasi" : "menolak"} bukti (${response.status}).`,
        );
      }
      setMessage(
        decision === "verify"
          ? `Penyaluran ${entry.orderNumber} sudah diverifikasi.`
          : `Bukti ${entry.orderNumber} ditolak dan dapat dikirim ulang oleh penyalur.`,
      );
      setRejectionReasons((current) => ({
        ...current,
        [distributionId]: "",
      }));
      await loadEntries();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Gagal memproses verifikasi penyaluran.",
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-gray-500">FeedCare</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
            Penyaluran FeedCare
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            {role === "ADMIN"
              ? "Pantau tugas penyaluran dan verifikasi bukti sebelum pesanan dinyatakan selesai."
              : "Terima pesanan produk FeedCare, ambil foto langsung dari kamera, dan kirim bukti beserta lokasi."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadEntries()}
          disabled={isLoading}
          className="min-h-10 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
        >
          {isLoading ? "Memuat..." : "Muat ulang"}
        </button>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="rounded-xl bg-green-50 p-4 text-sm text-green-700"
        >
          {message}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Menunggu penyalur" count={available.length} />
        <SummaryCard title="Perlu didokumentasikan" count={assigned.length} />
        <SummaryCard title="Menunggu verifikasi" count={submitted.length} />
        <SummaryCard title="Sudah diverifikasi" count={verified.length} />
      </div>

      {selectedDistributionId && (
        <section className="rounded-2xl border border-[#B7D9C3] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#2F7D4A]">
                Penyalur: PetHub
              </p>
              <h2 className="mt-1 text-lg font-bold text-gray-900">
                {selectedEntry
                  ? `Dokumentasi ${selectedEntry.orderNumber}`
                  : "Memuat tugas penyaluran..."}
              </h2>
              {selectedEntry && (
                <p className="mt-1 text-sm text-gray-600">
                  {selectedEntry.itemName} · {selectedEntry.quantity} item untuk{" "}
                  {selectedEntry.buyerName}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={closeCamera}
              disabled={isSubmitting}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              Tutup kamera
            </button>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
            <div>
              {cameraError && (
                <p
                  role="alert"
                  className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
                >
                  {cameraError}
                </p>
              )}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                aria-label="Pratinjau kamera untuk bukti penyaluran"
                className="aspect-video w-full rounded-xl bg-gray-950 object-cover"
              />
              <p className="mt-2 text-xs leading-5 text-gray-500">
                Foto hanya dapat diambil dari kamera. Setiap foto akan meminta
                lokasi GPS saat diambil.
              </p>
              <button
                type="button"
                onClick={() => void capturePhoto()}
                disabled={isCapturing || photos.length >= MAX_PHOTOS}
                className="mt-3 min-h-11 w-full rounded-xl bg-[#2F7D4A] px-4 py-3 text-sm font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60 sm:w-auto"
              >
                {isCapturing ? "Mengambil foto dan lokasi..." : "Ambil foto"}
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-gray-900">
                  Foto bukti ({photos.length}/{MAX_PHOTOS})
                </h3>
                <span className="text-xs text-gray-500">
                  Minimal {MIN_PHOTOS}
                </span>
              </div>
              {photos.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-gray-300 p-5 text-center text-sm text-gray-500">
                  Belum ada foto. Ambil setidaknya tiga foto dari kamera.
                </p>
              ) : (
                <ul className="mt-3 max-h-[360px] space-y-3 overflow-y-auto">
                  {photos.map((photo, index) => (
                    <li
                      key={photo.previewUrl}
                      className="flex gap-3 rounded-xl border border-gray-200 p-2.5"
                    >
                      <Image
                        src={photo.previewUrl}
                        alt={`Bukti penyaluran ${index + 1}`}
                        width={96}
                        height={80}
                        unoptimized
                        className="h-20 w-24 rounded-lg bg-gray-100 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-800">
                          Foto {index + 1}
                        </p>
                        <p className="mt-1 break-all text-xs text-gray-500">
                          {photo.latitude.toFixed(6)},{" "}
                          {photo.longitude.toFixed(6)}
                        </p>
                        <a
                          href={getMapUrl(photo.latitude, photo.longitude)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block text-xs font-medium text-[#2F7D4A] underline"
                        >
                          Lihat lokasi
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePhoto(index)}
                        aria-label={`Hapus foto ${index + 1}`}
                        className="self-start rounded-md px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Hapus
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => void submitEvidence()}
                disabled={isSubmitting || photos.length < MIN_PHOTOS}
                className="mt-4 min-h-11 w-full rounded-xl bg-[#064E36] px-4 py-3 text-sm font-bold text-white hover:bg-[#0A6446] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Mengirim bukti..." : "Submit bukti penyaluran"}
              </button>
              <p className="mt-2 text-xs leading-5 text-gray-500">
                Pesanan belum dianggap selesai sampai Admin memverifikasi bukti.
              </p>
            </div>
          </div>
        </section>
      )}

      {role === "FEEDCARE_DISTRIBUTOR" ? (
        <>
          <EntrySection
            title="Pesanan siap disalurkan"
            description="Hanya pesanan produk dengan pembayaran terverifikasi yang muncul di sini."
            empty="Belum ada pesanan yang siap disalurkan."
            isLoading={isLoading}
            entries={available}
            renderEntry={(entry) => (
              <OrderCard
                key={entry.orderId}
                entry={entry}
                action={
                  <button
                    type="button"
                    onClick={() => void acceptOrder(entry)}
                    disabled={busyId === entry.orderId}
                    className="min-h-10 rounded-lg bg-[#2F7D4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60"
                  >
                    {busyId === entry.orderId
                      ? "Memproses..."
                      : "Terima untuk disalurkan"}
                  </button>
                }
              />
            )}
          />
          <EntrySection
            title="Tugas saya"
            description="Tugas yang Anda terima. Bukti yang ditolak dapat diperbarui dan dikirim ulang."
            empty="Anda belum menerima tugas penyaluran."
            isLoading={isLoading}
            entries={assigned}
            renderEntry={(entry) => (
              <OrderCard
                key={entry.orderId}
                entry={entry}
                action={
                  entry.distributionId ? (
                    <button
                      type="button"
                      onClick={() =>
                        entry.distributionId && openCamera(entry.distributionId)
                      }
                      className="min-h-10 rounded-lg border border-[#2F7D4A] px-4 py-2 text-sm font-semibold text-[#2F7D4A] hover:bg-[#EEF7F1]"
                    >
                      {entry.status === "REJECTED"
                        ? "Ambil ulang bukti"
                        : "Buka kamera"}
                    </button>
                  ) : null
                }
              />
            )}
          />
          <EntrySection
            title="Menunggu verifikasi"
            description="Bukti sudah dikirim dan belum dianggap selesai."
            empty="Belum ada bukti yang menunggu verifikasi."
            isLoading={isLoading}
            entries={submitted}
            renderEntry={(entry) => (
              <OrderCard key={entry.orderId} entry={entry} />
            )}
          />
          <EntrySection
            title="Selesai"
            description="Penyaluran yang sudah diverifikasi Admin."
            empty="Belum ada penyaluran yang diverifikasi."
            isLoading={isLoading}
            entries={verified}
            renderEntry={(entry) => (
              <OrderCard key={entry.orderId} entry={entry} />
            )}
          />
        </>
      ) : (
        <>
          <EntrySection
            title="Menunggu verifikasi"
            description="Tinjau dokumentasi dan lokasi sebelum menyelesaikan penyaluran."
            empty="Tidak ada bukti yang menunggu verifikasi."
            isLoading={isLoading}
            entries={submitted}
            renderEntry={(entry) => (
              <OrderCard
                key={entry.orderId}
                entry={entry}
                showEvidence
                action={
                  entry.distributionId ? (
                    <VerificationActions
                      entry={entry}
                      busy={busyId === entry.distributionId}
                      reason={rejectionReasons[entry.distributionId] ?? ""}
                      onReasonChange={(reason) =>
                        setRejectionReasons((current) => ({
                          ...current,
                          [entry.distributionId ?? ""]: reason,
                        }))
                      }
                      onVerify={() => void review(entry, "verify")}
                      onReject={() => void review(entry, "reject")}
                    />
                  ) : null
                }
              />
            )}
          />
          <EntrySection
            title="Pesanan dan penyaluran lainnya"
            description="Status tugas dan nama akun yang menerima penugasan."
            empty="Belum ada pesanan produk FeedCare yang sudah dibayar."
            isLoading={isLoading}
            entries={entries.filter((entry) => entry.status !== "SUBMITTED")}
            renderEntry={(entry) => (
              <OrderCard key={entry.orderId} entry={entry} showEvidence />
            )}
          />
        </>
      )}
    </div>
  );
}

function EntrySection({
  title,
  description,
  empty,
  isLoading,
  entries,
  renderEntry,
}: {
  title: string;
  description: string;
  empty: string;
  isLoading: boolean;
  entries: DistributionEntry[];
  renderEntry: (entry: DistributionEntry) => ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        <p className="mt-1 text-sm text-gray-500">{description}</p>
      </div>
      {isLoading ? (
        <p role="status" className="py-8 text-center text-sm text-gray-500">
          Memuat pesanan...
        </p>
      ) : entries.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">{empty}</p>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {entries.map(renderEntry)}
        </div>
      )}
    </section>
  );
}

function OrderCard({
  entry,
  action,
  showEvidence = false,
}: {
  entry: DistributionEntry;
  action?: ReactNode;
  showEvidence?: boolean;
}) {
  return (
    <article className="rounded-xl border border-gray-200 p-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <div>
          <p className="font-bold text-gray-900">{entry.orderNumber}</p>
          <p className="mt-1 text-sm text-gray-700">{entry.itemName}</p>
          <p className="mt-1 text-xs text-gray-500">
            Dibeli oleh {entry.buyerName} · {entry.quantity} item ·{" "}
            {formatRupiah(entry.totalAmount)}
          </p>
          <p className="mt-2 inline-flex rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
            {statusLabels[entry.status]}
          </p>
          {entry.acceptedByName && (
            <p className="mt-2 text-xs text-gray-500">
              Diterima oleh {entry.acceptedByName} · Penyalur PetHub
            </p>
          )}
          {entry.acceptedAt && (
            <p className="mt-1 text-xs text-gray-500">
              Diterima {formatDate(entry.acceptedAt)}
            </p>
          )}
          {entry.submission?.rejectionReason && (
            <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">
              Alasan penolakan: {entry.submission.rejectionReason}
            </p>
          )}
          {entry.submission?.verifiedByName && (
            <p className="mt-2 text-xs text-gray-500">
              Diverifikasi oleh {entry.submission.verifiedByName}
              {entry.submission.verifiedAt
                ? ` · ${formatDate(entry.submission.verifiedAt)}`
                : ""}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {showEvidence && entry.submission && (
        <EvidenceGallery evidence={entry.submission.evidence} />
      )}
    </article>
  );
}

function EvidenceGallery({ evidence }: { evidence: Evidence[] }) {
  if (evidence.length === 0) {
    return (
      <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
        Bukti foto belum tersedia.
      </p>
    );
  }

  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {evidence.map((photo, index) => (
        <li
          key={photo.id}
          className="overflow-hidden rounded-xl border border-gray-200"
        >
          <a
            href={`${getApiBaseUrl()}${photo.imageUrl}`}
            target="_blank"
            rel="noreferrer"
            className="block"
          >
            <Image
              src={`${getApiBaseUrl()}${photo.imageUrl}`}
              alt={`Bukti penyaluran ${index + 1}`}
              width={640}
              height={360}
              unoptimized
              className="aspect-video w-full bg-gray-100 object-cover"
            />
          </a>
          <div className="p-3">
            <p className="text-xs font-semibold text-gray-700">
              Foto {index + 1} · {formatDate(photo.capturedAt)}
            </p>
            <p className="mt-1 break-all text-xs text-gray-500">
              {photo.latitude.toFixed(6)}, {photo.longitude.toFixed(6)}
            </p>
            <a
              href={getMapUrl(photo.latitude, photo.longitude)}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-xs font-medium text-[#2F7D4A] underline"
            >
              Buka lokasi peta
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

function VerificationActions({
  entry,
  busy,
  reason,
  onReasonChange,
  onVerify,
  onReject,
}: {
  entry: DistributionEntry;
  busy: boolean;
  reason: string;
  onReasonChange: (reason: string) => void;
  onVerify: () => void;
  onReject: () => void;
}) {
  return (
    <div className="space-y-2 sm:w-56">
      <button
        type="button"
        onClick={onVerify}
        disabled={busy}
        className="min-h-10 w-full rounded-lg bg-[#2F7D4A] px-3 py-2 text-sm font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60"
      >
        {busy ? "Memproses..." : "Verifikasi penyaluran"}
      </button>
      <label className="block">
        <span className="sr-only">Alasan penolakan {entry.orderNumber}</span>
        <textarea
          value={reason}
          maxLength={500}
          onChange={(event) => onReasonChange(event.target.value)}
          placeholder="Alasan jika bukti perlu diperbaiki"
          className="min-h-20 w-full rounded-lg border border-gray-300 p-2 text-xs text-gray-800"
        />
      </label>
      <button
        type="button"
        onClick={onReject}
        disabled={busy}
        className="min-h-10 w-full rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        Tolak dan minta bukti ulang
      </button>
    </div>
  );
}

function SummaryCard({ title, count }: { title: string; count: number }) {
  return (
    <article className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm text-gray-500">{title}</p>
      <p className="mt-2 text-2xl font-bold text-[#064E36]">{count}</p>
    </article>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatRupiah(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function getMapUrl(latitude: number, longitude: number) {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
}
