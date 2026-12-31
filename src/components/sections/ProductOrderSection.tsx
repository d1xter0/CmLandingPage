"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Image from "next/image";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Home,
  Loader2,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
} from "lucide-react";
import { SearchableCommuneSelect } from "@/components/ui/SearchableCommuneSelect";
import { SocialLinks } from "@/components/ui/SocialLinks";
import {
  buildArticleLabel,
  buildRefArticle,
  computeDeliveryFee,
  generateExternalOrderId,
  isSafeHttpUrl,
  normalizeAlgerianPhone,
  sanitizeNameInput,
  validateCheckoutOrder,
} from "@/lib/delivery/orderMapper";
import {
  ECOM_CONSTRAINTS,
  type DeliveryAccountFlags,
  type DeliveryCommune,
  type DeliveryLocationsResponse,
  type DeliveryStopdesk,
  type DeliveryWilaya,
  type DeliveryWilayasResponse,
  type OrderFieldErrors,
  type StopdeskFlag,
} from "@/lib/delivery/types";
import { trackPurchase, trackViewContent } from "@/lib/meta-pixel";
import { formatPrice } from "@/lib/site";
import { cn } from "@/lib/utils";
import { sanitizePhoneInput } from "@/lib/validation";
import type { Product } from "@/types/product";

interface WilayaLocationsCacheEntry {
  communes: DeliveryCommune[];
  stopdesks: DeliveryStopdesk[];
}

interface OrderConfirmation {
  idExterne: string;
  productName: string;
  article: string;
  nomComplet: string;
  mobile1: string;
  mobile2: string;
  wilayaLabel: string;
  stopdesk: StopdeskFlag;
  commune: string;
  codeStopdesk: string;
  nomStopdesk: string;
  adresse: string;
  noteFournisseur: string;
  quantite: number;
  prixProduit: number;
  prixLivraison: number;
  total: number;
}

interface ProductOrderSectionProps {
  product: Product;
}

const LAST_ORDER_KEY = "cm_last_order_meta";
const COOLDOWN_MS = 30_000;
const DUPLICATE_CLIENT_MS = 5 * 60 * 1000;
const MIN_FILL_TIME_MS = 2000;

export function ProductOrderSection({ product }: ProductOrderSectionProps) {
  const variants = product.variants;
  const [selectedId, setSelectedId] = useState(variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);

  // Customer info
  const [nomComplet, setNomComplet] = useState("");
  const [mobile1, setMobile1] = useState("");
  const [mobile2, setMobile2] = useState("");
  const [noteFournisseur, setNoteFournisseur] = useState("");

  // Live E-com delivery reference state
  const [wilayas, setWilayas] = useState<DeliveryWilaya[]>([]);
  const [accountFlags, setAccountFlags] = useState<DeliveryAccountFlags>({
    stock: false,
    colis_0da: false,
  });
  const [wilayasLoading, setWilayasLoading] = useState(true);
  const [wilayasError, setWilayasError] = useState<string | null>(null);

  const [wilayaId, setWilayaId] = useState<number | null>(null);
  const [stopdesk, setStopdesk] = useState<StopdeskFlag>(0);
  const [commune, setCommune] = useState("");
  const [adresse, setAdresse] = useState("");
  const [codeStopdesk, setCodeStopdesk] = useState("");

  const [communes, setCommunes] = useState<DeliveryCommune[]>([]);
  const [stopdesks, setStopdesks] = useState<DeliveryStopdesk[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [locationsError, setLocationsError] = useState<string | null>(null);

  // Anti-bot, validation, and submission state
  const [website, setWebsite] = useState("");
  const [fieldErrors, setFieldErrors] = useState<OrderFieldErrors>({});
  const [cooldownMessage, setCooldownMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(
    null
  );

  const formPanelRef = useRef<HTMLDivElement>(null);
  const lastPayloadRef = useRef<string | null>(null);
  const formLoadedAtRef = useRef<number>(0);
  const locationsCacheRef = useRef<Map<number, WilayaLocationsCacheEntry>>(
    new Map()
  );
  const locationsAbortRef = useRef<AbortController | null>(null);

  const selected = variants.find((v) => v.id === selectedId) ?? variants[0];
  const unitPrice = selected?.price ?? product.price;
  const articleLabel = buildArticleLabel(product.name, selected?.shade);
  const refArticle = buildRefArticle(product.slug, selected?.id);

  const selectedWilaya = useMemo(
    () =>
      wilayaId === null
        ? null
        : (wilayas.find((w) => w.id === wilayaId) ?? null),
    [wilayaId, wilayas]
  );

  const selectedStopdesk = useMemo(
    () =>
      codeStopdesk
        ? (stopdesks.find((s) => s.code_stopdesk === codeStopdesk) ?? null)
        : null,
    [codeStopdesk, stopdesks]
  );

  const prixProduit = unitPrice * quantity;
  const prixLivraison = computeDeliveryFee(selectedWilaya, stopdesk);
  const total = prixProduit + prixLivraison;
  const exceedsMaxTotal = total > ECOM_CONSTRAINTS.TOTAL_MAX;
  const exceedsDoubleTarif =
    total > ECOM_CONSTRAINTS.DOUBLE_TARIF_THRESHOLD && !exceedsMaxTotal;
  const wilayaUnserved =
    selectedWilaya !== null &&
    !selectedWilaya.domicile &&
    !selectedWilaya.stopdesk;

  const loadWilayas = useCallback(async (signal?: AbortSignal) => {
    setWilayasLoading(true);
    setWilayasError(null);
    try {
      const res = await fetch("/api/delivery/wilayas", { signal });
      const data = (await res.json()) as Partial<DeliveryWilayasResponse> & {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok || !Array.isArray(data.wilayas)) {
        setWilayasError(
          data.error ?? "Impossible de charger les tarifs de livraison."
        );
        return;
      }
      setWilayas(data.wilayas);
      if (data.account) {
        setAccountFlags(data.account);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setWilayasError(
        "Impossible de charger les wilayas. Vérifiez votre connexion."
      );
    } finally {
      if (!signal?.aborted) {
        setWilayasLoading(false);
      }
    }
  }, []);

  const loadLocations = useCallback(async (id: number) => {
    locationsAbortRef.current?.abort();
    const cached = locationsCacheRef.current.get(id);
    if (cached) {
      setCommunes(cached.communes);
      setStopdesks(cached.stopdesks);
      setLocationsError(null);
      setLocationsLoading(false);
      return;
    }

    const controller = new AbortController();
    locationsAbortRef.current = controller;
    setLocationsLoading(true);
    setLocationsError(null);
    try {
      const res = await fetch(`/api/delivery/locations?id_wilaya=${id}`, {
        signal: controller.signal,
      });
      const data = (await res.json()) as Partial<DeliveryLocationsResponse> & {
        ok?: boolean;
        error?: string;
      };
      if (
        !res.ok ||
        !data.ok ||
        !Array.isArray(data.communes) ||
        !Array.isArray(data.stopdesks)
      ) {
        setCommunes([]);
        setStopdesks([]);
        setLocationsError(
          data.error ??
            "Impossible de charger les communes et bureaux Stop Desk."
        );
        return;
      }
      locationsCacheRef.current.set(id, {
        communes: data.communes,
        stopdesks: data.stopdesks,
      });
      setCommunes(data.communes);
      setStopdesks(data.stopdesks);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setCommunes([]);
      setStopdesks([]);
      setLocationsError(
        "Impossible de charger les communes. Veuillez réessayer."
      );
    } finally {
      if (!controller.signal.aborted) {
        setLocationsLoading(false);
      }
    }
  }, []);

  // Initial load: wilayas + tariffs (cached 24h on server & CDN)
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/delivery/wilayas", { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as Partial<DeliveryWilayasResponse> & {
          ok?: boolean;
          error?: string;
        };
        if (controller.signal.aborted) return;
        if (!res.ok || !data.ok || !Array.isArray(data.wilayas)) {
          setWilayasError(
            data.error ?? "Impossible de charger les tarifs de livraison."
          );
          return;
        }
        setWilayas(data.wilayas);
        if (data.account) {
          setAccountFlags(data.account);
        }
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setWilayasError(
          "Impossible de charger les wilayas. Vérifiez votre connexion."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setWilayasLoading(false);
        }
      });

    return () => {
      controller.abort();
      locationsAbortRef.current?.abort();
    };
  }, []);

  // Meta Pixel ViewContent + bot fill-time timer
  useEffect(() => {
    formLoadedAtRef.current = Date.now();
    trackViewContent({
      id: product.slug,
      name: product.name,
      value: product.price,
      currency: "DZD",
    });
  }, [product.slug, product.name, product.price]);

  const sendOrderInBackground = async (payloadJson: string) => {
    setSyncError(null);
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payloadJson,
        keepalive: true,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        fields?: OrderFieldErrors;
      };
      if (!res.ok || !data.ok) {
        if (data.fields) {
          setFieldErrors(data.fields);
        }
        setSyncError(
          data.error ?? "L'envoi a échoué. Veuillez réessayer ci-dessous."
        );
      }
    } catch {
      setSyncError(
        "Connexion interrompue. Appuyez sur Réessayer pour confirmer l'envoi."
      );
    }
  };

  const clearError = (field: keyof OrderFieldErrors) => {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev
    );
  };

  const handleWilayaChange = (rawValue: string) => {
    const nextId = rawValue ? Number(rawValue) : null;
    setWilayaId(nextId);
    setCommune("");
    setCodeStopdesk("");
    setAdresse("");
    setLocationsError(null);

    if (nextId === null) {
      locationsAbortRef.current?.abort();
      setCommunes([]);
      setStopdesks([]);
      setLocationsLoading(false);
    } else {
      const nextWilaya = wilayas.find((w) => w.id === nextId);
      if (nextWilaya) {
        // Automatically switch to the only available delivery mode
        if (stopdesk === 0 && !nextWilaya.domicile && nextWilaya.stopdesk) {
          setStopdesk(1);
        } else if (
          stopdesk === 1 &&
          !nextWilaya.stopdesk &&
          nextWilaya.domicile
        ) {
          setStopdesk(0);
        }

        if (!nextWilaya.domicile && !nextWilaya.stopdesk) {
          locationsAbortRef.current?.abort();
          setCommunes([]);
          setStopdesks([]);
          setLocationsLoading(false);
        } else {
          void loadLocations(nextId);
        }
      } else {
        void loadLocations(nextId);
      }
    }

    setFieldErrors((prev) => ({
      ...prev,
      id_wilaya: undefined,
      stopdesk: undefined,
      commune: undefined,
      code_stopdesk: undefined,
      adresse: undefined,
      total: undefined,
    }));
  };

  const handleModeChange = (nextMode: StopdeskFlag) => {
    if (selectedWilaya) {
      if (nextMode === 0 && !selectedWilaya.domicile) return;
      if (nextMode === 1 && !selectedWilaya.stopdesk) return;
    }
    setStopdesk(nextMode);
    if (nextMode === 0) {
      // Clear stopdesk selection when switching to Domicile
      setCodeStopdesk("");
      clearError("code_stopdesk");
    } else {
      // Clear commune & home address when switching to Stopdesk
      setCommune("");
      setAdresse("");
      clearError("commune");
      clearError("adresse");
    }
    clearError("stopdesk");
    clearError("total");
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCooldownMessage(null);

    if (locationsLoading) {
      setFieldErrors({
        [stopdesk === 0 ? "commune" : "code_stopdesk"]:
          "Chargement des localités en cours, merci de patienter…",
      });
      return;
    }

    const idExterne = generateExternalOrderId();

    const validation = validateCheckoutOrder(
      {
        id_externe: idExterne,
        nom_complet: nomComplet,
        mobile_1: mobile1,
        mobile_2: mobile2,
        id_wilaya: wilayaId,
        stopdesk,
        commune: stopdesk === 0 ? commune : "",
        code_stopdesk: stopdesk === 1 ? codeStopdesk : "",
        adresse: stopdesk === 0 ? adresse : "",
        article: articleLabel,
        ref_article: refArticle,
        quantite: quantity,
        prix_produit: prixProduit,
        note_fournisseur: noteFournisseur,
      },
      {
        wilaya: selectedWilaya,
        account: accountFlags,
        communes:
          stopdesk === 0 && communes.length > 0 ? communes : undefined,
        stopdesks:
          stopdesk === 1 && stopdesks.length > 0 ? stopdesks : undefined,
      }
    );

    if (!validation.ok) {
      setFieldErrors(validation.errors);
      return;
    }

    // Extra guard if stopdesk mode has zero stopdesks loaded
    if (stopdesk === 1 && stopdesks.length === 0) {
      setFieldErrors({
        code_stopdesk:
          "Aucun bureau Stop Desk n'est disponible pour cette wilaya.",
      });
      return;
    }
    if (stopdesk === 0 && communes.length === 0) {
      setFieldErrors({
        commune: "Aucune commune livrable n'est disponible pour cette wilaya.",
      });
      return;
    }

    setFieldErrors({});
    const { order } = validation;

    const confirmationSnapshot: OrderConfirmation = {
      idExterne: order.id_externe,
      productName: product.name,
      article: order.article,
      nomComplet: order.nom_complet,
      mobile1: order.mobile_1,
      mobile2: order.mobile_2,
      wilayaLabel: `${String(order.id_wilaya).padStart(2, "0")} - ${order.wilaya_nom}`,
      stopdesk: order.stopdesk,
      commune: order.commune,
      codeStopdesk: order.code_stopdesk,
      nomStopdesk: order.nom_stopdesk || selectedStopdesk?.nom_bureau || "",
      adresse: order.adresse,
      noteFournisseur: order.note_fournisseur,
      quantite: order.quantite,
      prixProduit: order.prix_produit,
      prixLivraison: order.prix_livraison,
      total: order.total,
    };

    const elapsedMs = formLoadedAtRef.current
      ? Date.now() - formLoadedAtRef.current
      : 0;

    // Silent drop for automated bots without firing Meta Purchase
    if (website.trim().length > 0 || elapsedMs < MIN_FILL_TIME_MS) {
      setConfirmation(confirmationSnapshot);
      return;
    }

    // Prevent accidental double-orders / rapid spam from the same browser
    const orderSignature = `${order.mobile_1}|${order.ref_article}`;
    try {
      const raw = window.localStorage.getItem(LAST_ORDER_KEY);
      if (raw) {
        const last = JSON.parse(raw) as { sig?: string; ts?: number };
        const age = Date.now() - (last.ts ?? 0);
        if (last.sig === orderSignature && age < DUPLICATE_CLIENT_MS) {
          setCooldownMessage(
            "Cette commande vient déjà d'être envoyée. Nous allons vous appeler pour confirmer."
          );
          return;
        }
        if (age < COOLDOWN_MS) {
          setCooldownMessage(
            "Une commande vient d'être envoyée. Merci de patienter quelques secondes."
          );
          return;
        }
      }
      window.localStorage.setItem(
        LAST_ORDER_KEY,
        JSON.stringify({ sig: orderSignature, ts: Date.now() })
      );
    } catch {
      // Ignore storage errors (private mode / strict browser settings)
    }

    const payloadJson = JSON.stringify({
      productSlug: product.slug,
      variantId: selected?.id,
      id_externe: order.id_externe,
      nom_complet: order.nom_complet,
      mobile_1: order.mobile_1,
      mobile_2: order.mobile_2,
      id_wilaya: order.id_wilaya,
      stopdesk: order.stopdesk,
      commune: order.commune,
      code_stopdesk: order.code_stopdesk,
      adresse: order.adresse,
      quantite: order.quantite,
      note_fournisseur: order.note_fournisseur,
      website,
      elapsedMs,
    });

    lastPayloadRef.current = payloadJson;

    // Fire Meta Purchase only for validated, non-bot orders
    trackPurchase({
      id: product.slug,
      name: product.name,
      variant: selected?.shade,
      quantity: order.quantite,
      value: order.total,
      currency: "DZD",
    });

    setConfirmation(confirmationSnapshot);

    requestAnimationFrame(() => {
      formPanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });

    void sendOrderInBackground(payloadJson);
  };

  const handleReset = () => {
    setConfirmation(null);
    setFieldErrors({});
    setCooldownMessage(null);
    setSyncError(null);
    lastPayloadRef.current = null;
    formLoadedAtRef.current = Date.now();
    setNomComplet("");
    setMobile1("");
    setMobile2("");
    setNoteFournisseur("");
    locationsAbortRef.current?.abort();
    setWilayaId(null);
    setCommunes([]);
    setStopdesks([]);
    setLocationsError(null);
    setLocationsLoading(false);
    setCommune("");
    setAdresse("");
    setCodeStopdesk("");
    setStopdesk(0);
    setQuantity(1);
    setWebsite("");
  };

  const displayImage = selected?.image ?? product.heroImage;
  const displayAlt = selected?.alt ?? product.heroAlt;
  const displayPosition =
    selected?.objectPosition ?? product.heroObjectPosition ?? "50% 50%";

  const normalizedPhone1Preview = normalizeAlgerianPhone(mobile1);
  const homeDisabled = selectedWilaya !== null && !selectedWilaya.domicile;
  const stopdeskDisabled = selectedWilaya !== null && !selectedWilaya.stopdesk;

  return (
    <section
      id="order"
      className="mx-auto max-w-6xl px-4 pt-4 pb-12 sm:px-8 sm:pt-6 sm:pb-20 scroll-mt-16"
    >
      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-x-12 lg:gap-y-8 items-start">
        {/* Galerie produit : photo principale + vignettes couleur */}
        <div className="lg:col-span-7 lg:col-start-1">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-surface shadow-sm">
            <Image
              key={selected?.id ?? product.slug}
              src={displayImage}
              alt={displayAlt}
              fill
              preload
              fetchPriority="high"
              placeholder="blur"
              quality={92}
              sizes="(max-width: 1024px) 100vw, 680px"
              style={{ objectPosition: displayPosition }}
              className="object-cover"
            />

            {product.badge && (
              <span className="pointer-events-none absolute top-3.5 left-3.5 rounded-full bg-background/90 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-foreground backdrop-blur-sm">
                {product.badge}
              </span>
            )}
          </div>

          {variants.length > 1 && (
            <div
              className={cn(
                "mt-3 grid gap-2 sm:gap-3",
                variants.length <= 2
                  ? "grid-cols-2"
                  : variants.length === 3
                    ? "grid-cols-3"
                    : "grid-cols-4"
              )}
              role="radiogroup"
              aria-label="Choisir la couleur du produit"
            >
              {variants.map((variant) => {
                const active = variant.id === selected?.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setSelectedId(variant.id);
                      if (confirmation) setConfirmation(null);
                    }}
                    className={cn(
                      "group flex flex-col overflow-hidden rounded-md border bg-surface text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-11",
                      active
                        ? "border-foreground ring-1 ring-foreground"
                        : "border-border hover:border-foreground/40"
                    )}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden">
                      <Image
                        src={variant.image}
                        alt={variant.shade}
                        fill
                        quality={85}
                        sizes="(max-width: 640px) 24vw, 170px"
                        style={{
                          objectPosition: variant.objectPosition ?? "50% 50%",
                        }}
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex items-center justify-center sm:justify-start gap-1.5 bg-background px-1.5 py-2 sm:px-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-foreground/15"
                        style={{ backgroundColor: variant.swatchHex }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-[11px] font-medium text-foreground">
                        {variant.shade.split(" ")[0]}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Formulaire de commande directe (mobile-first, COD, E-com Delivery API v2) */}
        <div
          ref={formPanelRef}
          className="lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-20"
        >
          {confirmation ? (
            <div className="rounded-md border border-border bg-surface/50 p-6 sm:p-8 text-center">
              <CheckCircle2 className="mx-auto h-11 w-11 text-accent stroke-[1.5]" />
              <h2 className="mt-3 font-serif text-3xl font-normal text-foreground">
                Commande reçue
              </h2>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-foreground tabular-nums">
                Réf. {confirmation.idExterne}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Merci,{" "}
                <span className="text-foreground font-medium">
                  {confirmation.nomComplet}
                </span>
                . Nous vous contacterons au{" "}
                <span className="text-foreground font-medium tabular-nums">
                  {confirmation.mobile1}
                </span>{" "}
                très prochainement pour confirmer votre livraison.
              </p>

              {syncError && (
                <div
                  role="alert"
                  className="mt-4 flex flex-col items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
                >
                  <p className="flex items-center gap-1.5 font-medium">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {syncError}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (lastPayloadRef.current) {
                        void sendOrderInBackground(lastPayloadRef.current);
                      }
                    }}
                    className="rounded-full bg-red-800 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-white cursor-pointer hover:bg-red-900"
                  >
                    Réessayer
                  </button>
                </div>
              )}

              <dl className="mt-6 space-y-2.5 border-y border-border py-4 text-sm text-left">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Article</dt>
                  <dd className="font-medium text-foreground text-right">
                    {confirmation.article}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Quantité</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {confirmation.quantite}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Wilaya</dt>
                  <dd className="font-medium text-foreground text-right">
                    {confirmation.wilayaLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Mode</dt>
                  <dd className="font-medium text-foreground text-right">
                    {confirmation.stopdesk === 1 ? "Stop Desk" : "À domicile"}
                  </dd>
                </div>
                {confirmation.stopdesk === 0 ? (
                  <>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted">Commune</dt>
                      <dd className="font-medium text-foreground text-right">
                        {confirmation.commune}
                      </dd>
                    </div>
                    {confirmation.adresse && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted">Adresse</dt>
                        <dd className="font-medium text-foreground text-right">
                          {confirmation.adresse}
                        </dd>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Bureau Stop Desk</dt>
                    <dd className="font-medium text-foreground text-right">
                      {confirmation.nomStopdesk || confirmation.codeStopdesk}{" "}
                      <span className="text-muted tabular-nums">
                        ({confirmation.codeStopdesk})
                      </span>
                    </dd>
                  </div>
                )}
                {confirmation.mobile2 && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">2e téléphone</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {confirmation.mobile2}
                    </dd>
                  </div>
                )}
                {confirmation.noteFournisseur && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Note</dt>
                    <dd className="font-medium text-foreground text-right">
                      {confirmation.noteFournisseur}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Livraison</dt>
                  <dd className="font-medium text-foreground tabular-nums text-right">
                    {formatPrice(confirmation.prixLivraison)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pt-2 border-t border-border/70">
                  <dt className="font-medium text-foreground">Total COD</dt>
                  <dd className="font-semibold text-foreground tabular-nums">
                    {formatPrice(confirmation.total)}
                  </dd>
                </div>
              </dl>

              <div className="mt-6">
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted">
                  Suivez-nous pour voir nos nouveautés
                </p>
                <SocialLinks variant="pills" className="mt-3" />
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="mt-6 h-12 w-full rounded-full border border-foreground px-6 text-xs font-medium uppercase tracking-[0.16em] text-foreground transition-colors hover:bg-foreground hover:text-background cursor-pointer"
              >
                Passer une autre commande
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-md border border-border bg-background p-5 sm:p-7 shadow-sm relative"
            >
              {/* Invisible honeypot field */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
              >
                <label htmlFor="company-website">Site web</label>
                <input
                  id="company-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              {/* Product header */}
              <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-accent">
                    {product.category}
                  </p>
                  <h1 className="mt-1 font-serif text-[1.95rem] sm:text-3xl font-normal text-foreground leading-tight">
                    {product.name}
                  </h1>
                  {selected && (
                    <p className="mt-0.5 text-xs text-muted">
                      {selected.shade}
                      {selected.note ? ` · ${selected.note}` : ""}
                    </p>
                  )}
                </div>
                <p className="text-lg sm:text-xl font-semibold text-foreground tabular-nums whitespace-nowrap pt-4">
                  {formatPrice(unitPrice)}
                </p>
              </div>

              {/* Sélecteur de couleur */}
              {variants.length > 1 && (
                <div className="mt-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                    Couleur :{" "}
                    <span className="text-foreground">{selected?.shade}</span>
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {variants.map((variant) => {
                      const active = variant.id === selected?.id;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedId(variant.id)}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                            active
                              ? "border-foreground bg-foreground text-background"
                              : "border-border bg-background text-foreground hover:border-foreground/40"
                          )}
                        >
                          <span
                            className={cn(
                              "h-3 w-3 shrink-0 rounded-full ring-1",
                              active
                                ? "ring-background/40"
                                : "ring-foreground/20"
                            )}
                            style={{ backgroundColor: variant.swatchHex }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{variant.shade}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantité */}
              <div className="mt-4 flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                  Quantité
                </span>
                <div className="inline-flex items-center rounded-full border border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setQuantity((q) =>
                        Math.max(ECOM_CONSTRAINTS.QUANTITE_MIN, q - 1)
                      );
                      clearError("total");
                    }}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-l-full text-foreground hover:bg-surface active:bg-surface cursor-pointer"
                    aria-label="Diminuer la quantité"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-9 text-center text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuantity((q) =>
                        Math.min(ECOM_CONSTRAINTS.QUANTITE_MAX, q + 1)
                      );
                      clearError("total");
                    }}
                    disabled={quantity >= ECOM_CONSTRAINTS.QUANTITE_MAX}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-r-full text-foreground hover:bg-surface active:bg-surface disabled:opacity-40 cursor-pointer"
                    aria-label="Augmenter la quantité"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Coordonnées client */}
              <div className="mt-5 space-y-3.5 border-t border-border pt-5">
                <div>
                  <label
                    htmlFor="customer-name"
                    className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5"
                  >
                    Nom complet <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="customer-name"
                    name="nom_complet"
                    type="text"
                    required
                    maxLength={ECOM_CONSTRAINTS.NOM_COMPLET_MAX}
                    autoComplete="name"
                    value={nomComplet}
                    onChange={(e) => {
                      setNomComplet(sanitizeNameInput(e.target.value));
                      clearError("nom_complet");
                    }}
                    placeholder="Ex: Amira Benali"
                    aria-invalid={Boolean(fieldErrors.nom_complet)}
                    className={cn(
                      "h-12 w-full rounded-md border bg-background px-3.5 text-base text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-1",
                      fieldErrors.nom_complet
                        ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                        : "border-border focus:border-foreground focus:ring-foreground"
                    )}
                  />
                  {fieldErrors.nom_complet && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-red-700"
                    >
                      {fieldErrors.nom_complet}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="customer-phone-1"
                      className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5"
                    >
                      Téléphone <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="customer-phone-1"
                      name="mobile_1"
                      type="tel"
                      inputMode="tel"
                      maxLength={20}
                      required
                      autoComplete="tel"
                      value={mobile1}
                      onChange={(e) => {
                        setMobile1(sanitizePhoneInput(e.target.value));
                        clearError("mobile_1");
                      }}
                      onBlur={() => {
                        if (mobile1.trim()) {
                          setMobile1(normalizeAlgerianPhone(mobile1));
                        }
                      }}
                      placeholder="05 / 06 / 07..."
                      aria-invalid={Boolean(fieldErrors.mobile_1)}
                      className={cn(
                        "h-12 w-full rounded-md border bg-background px-3.5 text-base text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-1 tabular-nums",
                        fieldErrors.mobile_1
                          ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                          : "border-border focus:border-foreground focus:ring-foreground"
                      )}
                    />
                    {mobile1.trim() &&
                      normalizedPhone1Preview !== mobile1.trim() &&
                      /^0[567]\d{8}$/.test(normalizedPhone1Preview) && (
                        <p className="mt-1 text-[11px] text-muted tabular-nums">
                          Normalisé : {normalizedPhone1Preview}
                        </p>
                      )}
                    {fieldErrors.mobile_1 && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-red-700"
                      >
                        {fieldErrors.mobile_1}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="customer-phone-2"
                      className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5"
                    >
                      2e téléphone{" "}
                      <span className="text-[10px] font-normal normal-case tracking-normal text-muted/80">
                        (optionnel)
                      </span>
                    </label>
                    <input
                      id="customer-phone-2"
                      name="mobile_2"
                      type="tel"
                      inputMode="tel"
                      maxLength={ECOM_CONSTRAINTS.MOBILE_MAX}
                      value={mobile2}
                      onChange={(e) => {
                        setMobile2(sanitizePhoneInput(e.target.value));
                        clearError("mobile_2");
                      }}
                      onBlur={() => {
                        if (mobile2.trim()) {
                          setMobile2(normalizeAlgerianPhone(mobile2));
                        }
                      }}
                      placeholder="Autre numéro"
                      aria-invalid={Boolean(fieldErrors.mobile_2)}
                      className={cn(
                        "h-12 w-full rounded-md border bg-background px-3.5 text-base text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-1 tabular-nums",
                        fieldErrors.mobile_2
                          ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                          : "border-border focus:border-foreground focus:ring-foreground"
                      )}
                    />
                    {fieldErrors.mobile_2 && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-red-700"
                      >
                        {fieldErrors.mobile_2}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Wilaya, Mode de livraison & Localité */}
              <div className="mt-5 space-y-4 border-t border-border pt-5">
                <div>
                  <label
                    htmlFor="customer-wilaya"
                    className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5"
                  >
                    Wilaya <span className="text-red-600">*</span>
                  </label>

                  {wilayasError ? (
                    <div
                      role="alert"
                      className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                    >
                      <span>{wilayasError}</span>
                      <button
                        type="button"
                        onClick={() => void loadWilayas()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-800 px-3 py-1 text-[11px] font-medium text-white cursor-pointer hover:bg-red-900"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Réessayer
                      </button>
                    </div>
                  ) : (
                    <div className="relative">
                      <select
                        id="customer-wilaya"
                        name="id_wilaya"
                        required
                        disabled={wilayasLoading || wilayas.length === 0}
                        value={wilayaId ?? ""}
                        onChange={(e) => handleWilayaChange(e.target.value)}
                        aria-invalid={Boolean(fieldErrors.id_wilaya)}
                        className={cn(
                          "h-12 w-full appearance-none rounded-md border bg-background pl-3.5 pr-10 text-base text-foreground focus:outline-none focus:ring-1 disabled:cursor-not-allowed disabled:opacity-60",
                          fieldErrors.id_wilaya
                            ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                            : "border-border focus:border-foreground focus:ring-foreground"
                        )}
                      >
                        <option value="">
                          {wilayasLoading
                            ? "Chargement des wilayas…"
                            : "Sélectionnez votre wilaya"}
                        </option>
                        {wilayas.map((w) => {
                          const unavailable = !w.domicile && !w.stopdesk;
                          return (
                            <option
                              key={w.id}
                              value={w.id}
                              disabled={unavailable}
                            >
                              {w.id} - {w.libelle}
                              {unavailable ? " (Non desservie)" : ""}
                            </option>
                          );
                        })}
                      </select>
                      {wilayasLoading ? (
                        <Loader2
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted"
                        />
                      ) : (
                        <ChevronDown
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                        />
                      )}
                    </div>
                  )}

                  {wilayaUnserved && (
                    <p
                      role="alert"
                      className="mt-1.5 rounded-md border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                    >
                      Cette wilaya n&apos;est pas encore desservie. Veuillez
                      choisir une autre wilaya.
                    </p>
                  )}

                  {fieldErrors.id_wilaya && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-red-700"
                    >
                      {fieldErrors.id_wilaya}
                    </p>
                  )}
                </div>

                {/* Toggle Mode de livraison (0 = Domicile, 1 = Stopdesk) */}
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-2">
                    Mode de livraison
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={homeDisabled}
                      onClick={() => handleModeChange(0)}
                      aria-pressed={stopdesk === 0 && !homeDisabled}
                      className={cn(
                        "flex min-h-14 items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-left transition-colors",
                        homeDisabled
                          ? "cursor-not-allowed border-border bg-surface/40 opacity-55"
                          : stopdesk === 0
                            ? "cursor-pointer border-foreground bg-surface ring-1 ring-foreground"
                            : "cursor-pointer border-border bg-background hover:border-foreground/40"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Home className="h-4 w-4 shrink-0 text-accent" />
                        <span className="text-xs font-medium text-foreground leading-tight">
                          Domicile
                        </span>
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-foreground whitespace-nowrap">
                        {!selectedWilaya
                          ? "—"
                          : homeDisabled
                            ? "Indisponible"
                            : formatPrice(selectedWilaya.prix_domicile)}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={stopdeskDisabled}
                      onClick={() => handleModeChange(1)}
                      aria-pressed={stopdesk === 1 && !stopdeskDisabled}
                      className={cn(
                        "flex min-h-14 items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-left transition-colors",
                        stopdeskDisabled
                          ? "cursor-not-allowed border-border bg-surface/40 opacity-55"
                          : stopdesk === 1
                            ? "cursor-pointer border-foreground bg-surface ring-1 ring-foreground"
                            : "cursor-pointer border-border bg-background hover:border-foreground/40"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Building2 className="h-4 w-4 shrink-0 text-accent" />
                        <span className="text-xs font-medium text-foreground leading-tight">
                          Stop Desk
                        </span>
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-foreground whitespace-nowrap">
                        {!selectedWilaya
                          ? "—"
                          : stopdeskDisabled
                            ? "Indisponible"
                            : formatPrice(selectedWilaya.prix_stopdesk)}
                      </span>
                    </button>
                  </div>
                  {fieldErrors.stopdesk && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-red-700"
                    >
                      {fieldErrors.stopdesk}
                    </p>
                  )}
                </div>

                {/* Location fields depending on selected delivery mode */}
                {selectedWilaya && !wilayaUnserved && (
                  <div className="space-y-3.5">
                    {locationsLoading ? (
                      <div className="flex items-center gap-2 rounded-md border border-border bg-surface/40 px-3.5 py-3 text-xs text-muted">
                        <Loader2 className="h-4 w-4 animate-spin text-accent" />
                        Chargement des communes et bureaux Stop Desk…
                      </div>
                    ) : locationsError ? (
                      <div
                        role="alert"
                        className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                      >
                        <span>{locationsError}</span>
                        <button
                          type="button"
                          onClick={() => void loadLocations(selectedWilaya.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-800 px-3 py-1 text-[11px] font-medium text-white cursor-pointer hover:bg-red-900"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Réessayer
                        </button>
                      </div>
                    ) : stopdesk === 0 ? (
                      <>
                        <div>
                          <label
                            htmlFor="customer-commune"
                            className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5"
                          >
                            Commune <span className="text-red-600">*</span>
                          </label>
                          <SearchableCommuneSelect
                            id="customer-commune"
                            communes={communes}
                            value={commune}
                            wilayaName={selectedWilaya.libelle}
                            error={Boolean(fieldErrors.commune)}
                            disabled={communes.length === 0}
                            onChange={(val) => {
                              setCommune(val);
                              clearError("commune");
                            }}
                          />
                          {communes.length === 0 && (
                            <p className="mt-1 text-xs text-amber-800">
                              Aucune commune livrable trouvée pour cette wilaya.
                            </p>
                          )}
                          {fieldErrors.commune && (
                            <p
                              role="alert"
                              className="mt-1 text-xs font-medium text-red-700"
                            >
                              {fieldErrors.commune}
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label
                              htmlFor="customer-address"
                              className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted"
                            >
                              Adresse{" "}
                              <span className="text-[10px] font-normal normal-case tracking-normal text-muted/80">
                                (optionnel)
                              </span>
                            </label>
                            {adresse.length >= 75 && (
                              <span className="text-[10px] tabular-nums text-muted">
                                {adresse.length}/
                                {ECOM_CONSTRAINTS.ADRESSE_MAX}
                              </span>
                            )}
                          </div>
                          <input
                            id="customer-address"
                            name="adresse"
                            type="text"
                            maxLength={ECOM_CONSTRAINTS.ADRESSE_MAX}
                            value={adresse}
                            onChange={(e) => {
                              setAdresse(e.target.value);
                              clearError("adresse");
                            }}
                            placeholder="Rue, cité, numéro d'immeuble…"
                            aria-invalid={Boolean(fieldErrors.adresse)}
                            className={cn(
                              "h-12 w-full rounded-md border bg-background px-3.5 text-base text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-1",
                              fieldErrors.adresse
                                ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                                : "border-border focus:border-foreground focus:ring-foreground"
                            )}
                          />
                          {fieldErrors.adresse && (
                            <p
                              role="alert"
                              className="mt-1 text-xs font-medium text-red-700"
                            >
                              {fieldErrors.adresse}
                            </p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div>
                        <p className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5">
                          Bureau Stop Desk{" "}
                          <span className="text-red-600">*</span>
                        </p>

                        {stopdesks.length === 0 ? (
                          <p
                            role="alert"
                            className="rounded-md border border-amber-300/70 bg-amber-50 px-3 py-2.5 text-xs text-amber-900"
                          >
                            Aucun bureau Stop Desk trouvé pour{" "}
                            {selectedWilaya.libelle}.
                            {selectedWilaya.domicile
                              ? " Choisissez la livraison à domicile."
                              : ""}
                          </p>
                        ) : (
                          <div
                            role="radiogroup"
                            aria-label="Choisir un bureau Stop Desk"
                            className="max-h-60 space-y-2 overflow-y-auto pr-0.5"
                          >
                            {stopdesks.map((desk) => {
                              const active =
                                desk.code_stopdesk === codeStopdesk;
                              const safeMapUrl = isSafeHttpUrl(
                                desk.adresse_maps
                              )
                                ? desk.adresse_maps
                                : null;

                              return (
                                <div
                                  key={desk.id}
                                  className={cn(
                                    "rounded-md border px-3.5 py-2.5 transition-colors",
                                    active
                                      ? "border-foreground bg-surface ring-1 ring-foreground"
                                      : "border-border bg-background hover:border-foreground/40"
                                  )}
                                >
                                  <button
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => {
                                      setCodeStopdesk(desk.code_stopdesk);
                                      clearError("code_stopdesk");
                                    }}
                                    className="flex w-full items-start gap-2.5 text-left cursor-pointer"
                                  >
                                    <MapPin
                                      aria-hidden="true"
                                      className={cn(
                                        "mt-0.5 h-4 w-4 shrink-0",
                                        active ? "text-accent" : "text-muted"
                                      )}
                                    />
                                    <span className="min-w-0 flex-1">
                                      <span className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-xs font-semibold text-foreground">
                                          {desk.nom_bureau}
                                        </span>
                                        <span className="rounded bg-foreground/8 px-1.5 py-0.5 text-[10px] font-medium text-muted tabular-nums">
                                          {desk.code_stopdesk}
                                        </span>
                                      </span>
                                      {desk.adresse && (
                                        <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                                          {desk.adresse}
                                        </span>
                                      )}
                                    </span>
                                  </button>

                                  {safeMapUrl && (
                                    <div className="mt-1.5 pl-6">
                                      <a
                                        href={safeMapUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:text-accent-hover underline underline-offset-2"
                                      >
                                        Voir sur Google Maps
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {fieldErrors.code_stopdesk && (
                          <p
                            role="alert"
                            className="mt-1 text-xs font-medium text-red-700"
                          >
                            {fieldErrors.code_stopdesk}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Note fournisseur (optionnelle) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="customer-note"
                      className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted"
                    >
                      Note{" "}
                      <span className="text-[10px] font-normal normal-case tracking-normal text-muted/80">
                        (optionnel)
                      </span>
                    </label>
                    {noteFournisseur.length >= 180 && (
                      <span className="text-[10px] tabular-nums text-muted">
                        {noteFournisseur.length}/{ECOM_CONSTRAINTS.NOTE_MAX}
                      </span>
                    )}
                  </div>
                  <input
                    id="customer-note"
                    name="note_fournisseur"
                    type="text"
                    maxLength={ECOM_CONSTRAINTS.NOTE_MAX}
                    value={noteFournisseur}
                    onChange={(e) => {
                      setNoteFournisseur(e.target.value);
                      clearError("note_fournisseur");
                    }}
                    placeholder="Ex: Appeler avant de livrer, disponible l'après-midi…"
                    aria-invalid={Boolean(fieldErrors.note_fournisseur)}
                    className={cn(
                      "h-12 w-full rounded-md border bg-background px-3.5 text-base text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-1",
                      fieldErrors.note_fournisseur
                        ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                        : "border-border focus:border-foreground focus:ring-foreground"
                    )}
                  />
                  {fieldErrors.note_fournisseur && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-red-700"
                    >
                      {fieldErrors.note_fournisseur}
                    </p>
                  )}
                </div>
              </div>

              {/* Récapitulatif prix */}
              <div className="mt-5 space-y-1.5 rounded-md bg-surface/65 px-4 py-3.5 text-sm">
                <div className="flex justify-between text-muted">
                  <span>
                    {product.name} × {quantity}
                  </span>
                  <span className="tabular-nums">
                    {formatPrice(prixProduit)}
                  </span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>
                    Livraison{" "}
                    {selectedWilaya
                      ? stopdesk === 1
                        ? "(Stop Desk)"
                        : "(Domicile)"
                      : ""}
                  </span>
                  <span className="tabular-nums">
                    {selectedWilaya
                      ? formatPrice(prixLivraison)
                      : "À définir"}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-foreground">
                  <span>Total COD</span>
                  <span className="tabular-nums">{formatPrice(total)}</span>
                </div>
              </div>

              {exceedsMaxTotal && (
                <p
                  role="alert"
                  className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  Le total dépasse le plafond autorisé de{" "}
                  {formatPrice(ECOM_CONSTRAINTS.TOTAL_MAX)} par colis.
                </p>
              )}

              {exceedsDoubleTarif && (
                <p className="mt-3 rounded-md border border-amber-300/70 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  Au-delà de {formatPrice(ECOM_CONSTRAINTS.DOUBLE_TARIF_THRESHOLD)}
                  , le transporteur double le tarif de livraison.
                </p>
              )}

              {fieldErrors.total && !exceedsMaxTotal && (
                <p
                  role="alert"
                  className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  {fieldErrors.total}
                </p>
              )}

              {cooldownMessage && (
                <p
                  role="alert"
                  className="mt-3 rounded-md border border-amber-300/70 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
                >
                  {cooldownMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  wilayasLoading ||
                  Boolean(wilayasError) ||
                  wilayaUnserved ||
                  exceedsMaxTotal
                }
                className="mt-4 inline-flex h-13 w-full items-center justify-center rounded-full bg-foreground text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors hover:bg-foreground/85 active:bg-foreground/80 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                Commander · {formatPrice(total)}
              </button>

              <p className="mt-2.5 text-center text-[11px] text-muted">
                Paiement à la livraison · Confirmation par téléphone avant envoi.
              </p>
            </form>
          )}
        </div>

        {/* Description produit */}
        <div className="lg:col-span-7 lg:col-start-1 lg:row-start-2 border-t border-border pt-7 sm:pt-8">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-accent">
            À propos du modèle
          </p>
          <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-normal leading-snug text-foreground">
            {product.description.heading}
          </h2>
          <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-muted">
            {product.description.body}
          </p>

          <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {product.description.highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm text-foreground/90"
              >
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-accent">
                  <Check className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                </span>
                <span className="leading-snug">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
