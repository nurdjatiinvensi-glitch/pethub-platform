"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import type {
  NewMarketplaceAddress,
  MarketplaceLocationFeature,
  MarketplaceRegion,
  SavedMarketplaceAddress,
} from "../../../keranjang/lib/cart-client";
import {
  getMarketplaceRegions,
  searchMarketplaceLocations,
} from "../../../keranjang/lib/cart-client";
import type { FeedCareMember } from "../../../feedcare/components/FeedCareMemberGate";
import type { MapPosition } from "./AddressMap";

const AddressMap = dynamic(() => import("./AddressMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center rounded-xl bg-gray-100 text-sm text-gray-500">
      Memuat peta...
    </div>
  ),
});

type Region = MarketplaceRegion;
type PhotonFeature = MarketplaceLocationFeature;

async function getRegions(
  level: "provinces" | "regencies" | "districts",
  parentCode?: string,
  signal?: AbortSignal,
) {
  const result = await getMarketplaceRegions(level, parentCode, signal);
  return result.data;
}

async function searchPhoton(query: string, limit: number, signal?: AbortSignal) {
  const result = await searchMarketplaceLocations(query, limit, signal);
  return result.features;
}

function formatSuggestion(feature: PhotonFeature) {
  const { properties } = feature;
  const street = [
    properties.housenumber,
    properties.street ?? properties.name,
  ]
    .filter(Boolean)
    .join(" ");
  const area = [
    properties.district,
    properties.city,
    properties.county,
    properties.state,
    properties.postcode,
  ]
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(", ");
  return { street, area };
}

export default function AddressEditor({
  member,
  saving,
  onCancel,
  onSave,
}: {
  member: FeedCareMember;
  saving: boolean;
  onCancel: () => void;
  onSave: (address: NewMarketplaceAddress) => Promise<SavedMarketplaceAddress>;
}) {
  const [recipientName, setRecipientName] = useState(member.name);
  const [phone, setPhone] = useState(member.phone);
  const [provinces, setProvinces] = useState<Region[]>([]);
  const [cities, setCities] = useState<Region[]>([]);
  const [districts, setDistricts] = useState<Region[]>([]);
  const [provinceCode, setProvinceCode] = useState("");
  const [cityCode, setCityCode] = useState("");
  const [districtCode, setDistrictCode] = useState("");
  const [postalCodes, setPostalCodes] = useState<string[]>([]);
  const [postalCode, setPostalCode] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [selectedStreet, setSelectedStreet] = useState("");
  const [buildingName, setBuildingName] = useState("");
  const [details, setDetails] = useState("");
  const [position, setPosition] = useState<MapPosition | null>(null);
  const [suggestions, setSuggestions] = useState<PhotonFeature[]>([]);
  const [regionsLoading, setRegionsLoading] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [error, setError] = useState("");
  const [regionError, setRegionError] = useState("");
  const [searchError, setSearchError] = useState("");
  const province = provinces.find((entry) => entry.code === provinceCode);
  const city = cities.find((entry) => entry.code === cityCode);
  const district = districts.find((entry) => entry.code === districtCode);
  const locationQuery = useMemo(
    () =>
      [district?.name, city?.name, province?.name, "Indonesia"]
        .filter(Boolean)
        .join(", "),
    [city?.name, district?.name, province?.name],
  );

  useEffect(() => {
    const controller = new AbortController();
    getRegions("provinces", undefined, controller.signal)
      .then(setProvinces)
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setRegionError(
            cause instanceof Error ? cause.message : "Data provinsi gagal dimuat.",
          );
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!districtCode || !locationQuery) return;

    const controller = new AbortController();
    searchPhoton(locationQuery, 30, controller.signal)
      .then((features) => {
        const codes = [
          ...new Set(
            features
              .map((feature) => feature.properties.postcode?.trim())
              .filter((code): code is string => Boolean(code)),
          ),
        ].sort();
        setPostalCodes(codes);
        setPostalCode((current) =>
          codes.includes(current) ? current : codes[0] ?? "",
        );
        const center =
          features.find(
            (feature) =>
              feature.properties.name?.toLocaleLowerCase() ===
              district?.name.toLocaleLowerCase(),
          ) ?? features[0];
        if (center) {
          setPosition({
            latitude: center.geometry.coordinates[1],
            longitude: center.geometry.coordinates[0],
          });
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setRegionError(
            cause instanceof Error
              ? cause.message
              : "Data kode pos gagal dimuat.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRegionsLoading(false);
      });
    return () => controller.abort();
  }, [district?.name, districtCode, locationQuery]);

  useEffect(() => {
    if (
      streetAddress.trim().length < 3 ||
      streetAddress === selectedStreet ||
      !districtCode ||
      !locationQuery
    )
      return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSuggestionsLoading(true);
      setSearchError("");
      searchPhoton(
        `${streetAddress.trim()}, ${locationQuery}`,
        6,
        controller.signal,
      )
        .then(setSuggestions)
        .catch((cause) => {
          if (!controller.signal.aborted) {
            setSearchError(
              cause instanceof Error
                ? cause.message
                : "Pencarian alamat gagal dimuat.",
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setSuggestionsLoading(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [districtCode, locationQuery, selectedStreet, streetAddress]);

  async function handleProvinceChange(code: string) {
    setProvinceCode(code);
    setCityCode("");
    setDistrictCode("");
    setCities([]);
    setDistricts([]);
    setPosition(null);
    setPostalCodes([]);
    setPostalCode("");
    setStreetAddress("");
    setSelectedStreet("");
    setBuildingName("");
    setDetails("");
    setSuggestions([]);
    setRegionError("");
    if (!code) return;
    setRegionsLoading(true);
    try {
      setCities(await getRegions("regencies", code));
    } catch (cause) {
      setRegionError(
        cause instanceof Error ? cause.message : "Data kota gagal dimuat.",
      );
    } finally {
      setRegionsLoading(false);
    }
  }

  async function handleCityChange(code: string) {
    setCityCode(code);
    setDistrictCode("");
    setDistricts([]);
    setPosition(null);
    setPostalCodes([]);
    setPostalCode("");
    setStreetAddress("");
    setSelectedStreet("");
    setBuildingName("");
    setDetails("");
    setSuggestions([]);
    setRegionError("");
    if (!code) return;
    setRegionsLoading(true);
    try {
      setDistricts(
        await         getRegions("districts", code),
      );
    } catch (cause) {
      setRegionError(
        cause instanceof Error ? cause.message : "Data kecamatan gagal dimuat.",
      );
    } finally {
      setRegionsLoading(false);
    }
  }

  function chooseSuggestion(feature: PhotonFeature) {
    const result = formatSuggestion(feature);
    if (result.street) {
      setStreetAddress(result.street);
      setSelectedStreet(result.street);
    }
    setSuggestions([]);
    setPosition({
      latitude: feature.geometry.coordinates[1],
      longitude: feature.geometry.coordinates[0],
    });
    const code = feature.properties.postcode?.trim();
    if (code) {
      setPostalCodes((current) =>
        current.includes(code) ? current : [...current, code].sort(),
      );
      setPostalCode(code);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!province || !city || !district || !position) {
      setError("Pilih provinsi, kota, kecamatan, kode pos, dan titik alamat di peta.");
      return;
    }

    try {
      await onSave({
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        provinceCode: province.code,
        province: province.name,
        cityCode: city.code,
        city: city.name,
        districtCode: district.code,
        district: district.name,
        postalCode: postalCode.trim(),
        streetAddress: streetAddress.trim(),
        buildingName: buildingName.trim() || null,
        details: details.trim() || null,
        latitude: position.latitude,
        longitude: position.longitude,
      });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Alamat gagal disimpan.",
      );
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-gray-950/50 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-address-title"
        className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#2F7D4A]">
              ALAMAT PENGIRIMAN
            </p>
            <h2
              id="new-address-title"
              className="mt-1 text-xl font-bold text-gray-900"
            >
              Alamat Baru
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup form alamat"
            onClick={onCancel}
            className="rounded-lg px-3 py-1 text-2xl leading-none text-gray-500 hover:bg-gray-100"
          >
            ×
          </button>
        </div>

        <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-700">
              Nama lengkap
              <input
                required
                maxLength={120}
                value={recipientName}
                onChange={(event) => setRecipientName(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 px-3 font-normal"
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Nomor telepon
              <input
                required
                maxLength={30}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 px-3 font-normal"
              />
            </label>
          </div>

          <section className="rounded-xl border border-gray-200 p-4">
            <h3 className="font-semibold text-gray-900">Lokasi</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-gray-700">
                Provinsi
                <select
                  required
                  value={provinceCode}
                  onChange={(event) =>
                    void handleProvinceChange(event.target.value)
                  }
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 font-normal"
                >
                  <option value="">Pilih provinsi</option>
                  {provinces.map((entry) => (
                    <option key={entry.code} value={entry.code}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700">
                Kota / kabupaten
                <select
                  required
                  disabled={!provinceCode || regionsLoading}
                  value={cityCode}
                  onChange={(event) => void handleCityChange(event.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 font-normal disabled:bg-gray-50"
                >
                  <option value="">Pilih kota / kabupaten</option>
                  {cities.map((entry) => (
                    <option key={entry.code} value={entry.code}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700">
                Kecamatan
                <select
                  required
                  disabled={!cityCode || regionsLoading}
                  value={districtCode}
                  onChange={(event) => {
                    const code = event.target.value;
                    setDistrictCode(code);
                    setRegionsLoading(Boolean(code));
                    setRegionError("");
                    setPostalCodes([]);
                    setStreetAddress("");
                    setSelectedStreet("");
                    setBuildingName("");
                    setPosition(null);
                    setPostalCode("");
                    setSuggestions([]);
                  }}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 font-normal disabled:bg-gray-50"
                >
                  <option value="">Pilih kecamatan</option>
                  {districts.map((entry) => (
                    <option key={entry.code} value={entry.code}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700">
                Kode pos
                {postalCodes.length ? (
                  <select
                    required
                    value={postalCode}
                    onChange={(event) => setPostalCode(event.target.value)}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 font-normal"
                  >
                    <option value="">Pilih kode pos</option>
                    {postalCodes.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    inputMode="numeric"
                    maxLength={10}
                    value={postalCode}
                    onChange={(event) => setPostalCode(event.target.value)}
                    placeholder={
                      districtCode && !regionsLoading
                        ? "Kode pos belum tersedia di OSM"
                        : "Pilih kecamatan terlebih dahulu"
                    }
                    disabled={!districtCode}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 px-3 font-normal disabled:bg-gray-50"
                  />
                )}
              </label>
            </div>
            {regionsLoading && (
              <p className="mt-2 text-xs text-gray-500">
                Memuat data wilayah dan kode pos...
              </p>
            )}
            {regionError && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {regionError}
              </p>
            )}
          </section>

          <section>
            <label
              htmlFor="address-street"
              className="text-sm font-medium text-gray-700"
            >
              Nama jalan, gedung, atau nomor rumah
            </label>
            <input
              id="address-street"
              required
              minLength={3}
              maxLength={250}
              autoComplete="street-address"
              value={streetAddress}
              onChange={(event) => {
                setStreetAddress(event.target.value);
                setSelectedStreet("");
                setSuggestions([]);
              }}
              placeholder="Contoh: Jalan Melati No. 10"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 px-3"
            />
            <label className="mt-3 block text-sm font-medium text-gray-700">
              Nama gedung / unit (opsional)
              <input
                maxLength={150}
                value={buildingName}
                onChange={(event) => setBuildingName(event.target.value)}
                placeholder="Contoh: Apartemen A, unit 12B"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 px-3 font-normal"
              />
            </label>
            {suggestionsLoading && (
              <p className="mt-2 text-xs text-gray-500">
                Mencari alamat di OpenStreetMap...
              </p>
            )}
            {searchError && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {searchError}
              </p>
            )}
            {suggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Saran alamat dari OpenStreetMap"
                className="mt-1 max-h-52 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg"
              >
                {suggestions.map((feature, index) => {
                  const formatted = formatSuggestion(feature);
                  return (
                    <li key={`${formatted.street}-${index}`}>
                      <button
                        type="button"
                        role="option"
                        aria-selected="false"
                        onClick={() => chooseSuggestion(feature)}
                        className="w-full border-b border-gray-100 px-3 py-2.5 text-left text-sm hover:bg-gray-50"
                      >
                        <span className="font-semibold text-gray-900">
                          {formatted.street || feature.properties.name}
                        </span>
                        <span className="ml-1 text-gray-600">
                          {formatted.area}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <label className="mt-4 block text-sm font-medium text-gray-700">
              Detail lainnya (opsional)
              <textarea
                rows={2}
                maxLength={500}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                placeholder="Patokan, warna pagar, atau instruksi untuk kurir"
                className="mt-1.5 w-full rounded-xl border border-gray-200 p-3 font-normal"
              />
            </label>
          </section>

          {position && (
            <section>
              <div className="mb-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <strong>Pastikan pin lokasi sudah tepat.</strong> Klik pada
                peta untuk menyesuaikan titik alamat.
              </div>
              <AddressMap position={position} onChange={setPosition} />
            </section>
          )}
          <p className="text-xs leading-5 text-gray-500">
            Saran alamat dan peta menggunakan OpenStreetMap. © OpenStreetMap
            contributors.
          </p>
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="min-h-11 rounded-xl border border-gray-200 px-5 text-sm font-semibold text-gray-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || !position}
              className="min-h-11 rounded-xl bg-[#2F7D4A] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Menyimpan alamat..." : "Simpan Alamat"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
