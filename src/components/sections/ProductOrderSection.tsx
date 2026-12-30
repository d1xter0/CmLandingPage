"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Home,
  Minus,
  Plus,
} from "lucide-react";
import { SocialLinks } from "@/components/ui/SocialLinks";
import algeriaWilayas from "@/data/algeria-wilayas.json";
import { formatPrice, siteConfig } from "@/lib/site";
import { trackPurchase, trackViewContent } from "@/lib/meta-pixel";
import {
  hasFieldErrors,
  sanitizeNameInput,
  sanitizePhoneInput,
  validateOrderFields,
  type OrderFieldErrors,
} from "@/lib/validation";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";

type DeliveryType = "home" | "office";

interface WilayaEntry {
  code: string;
  name: string;
  communes: string[];
}

interface OrderConfirmation {
  productName: string;
  name: string;
  phone: string;
  wilaya: string;
  commune: string;
  color: string;
  quantity: number;
  deliveryLabel: string;
  deliveryPrice: number;
  total: number;
}

interface ProductOrderSectionProps {
  product: Product;
}

const WILAYAS = algeriaWilayas as WilayaEntry[];
const LAST_ORDER_KEY = "cm_last_order_meta";
const COOLDOWN_MS = 30_000;
const DUPLICATE_CLIENT_MS = 5 * 60 * 1000;
const MIN_FILL_TIME_MS = 2000;

export function ProductOrderSection({ product }: ProductOrderSectionProps) {
  const variants = product.variants;
  const [selectedId, setSelectedId] = useState(variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [wilayaCode, setWilayaCode] = useState("");
  const [commune, setCommune] = useState("");
  const [delivery, setDelivery] = useState<DeliveryType>("home");
  const [website, setWebsite] = useState(""); // invisible honeypot
  const [fieldErrors, setFieldErrors] = useState<OrderFieldErrors>({});
  const [cooldownMessage, setCooldownMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(
    null
  );
  const formPanelRef = useRef<HTMLDivElement>(null);
  const lastPayloadRef = useRef<string | null>(null);
  const formLoadedAtRef = useRef<number>(0);

  const selected = variants.find((v) => v.id === selectedId) ?? variants[0];
  const unitPrice = selected?.price ?? product.price;

  const selectedWilaya = useMemo(
    () => WILAYAS.find((w) => w.code === wilayaCode) ?? null,
    [wilayaCode]
  );

  const deliveryOption = siteConfig.delivery[delivery];
  const subtotal = unitPrice * quantity;
  const total = subtotal + deliveryOption.price;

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
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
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

  const handleNameChange = (value: string) => {
    const cleaned = sanitizeNameInput(value);
    setName(cleaned);
    if (fieldErrors.name) {
      setFieldErrors((prev) => ({ ...prev, name: undefined }));
    }
  };

  const handlePhoneChange = (value: string) => {
    const cleaned = sanitizePhoneInput(value);
    setPhone(cleaned);
    if (fieldErrors.phone) {
      setFieldErrors((prev) => ({ ...prev, phone: undefined }));
    }
  };

  const handleWilayaChange = (code: string) => {
    setWilayaCode(code);
    setCommune("");
    if (fieldErrors.wilaya || fieldErrors.commune) {
      setFieldErrors((prev) => ({
        ...prev,
        wilaya: undefined,
        commune: undefined,
      }));
    }
  };

  const handleCommuneChange = (value: string) => {
    setCommune(value);
    if (fieldErrors.commune) {
      setFieldErrors((prev) => ({ ...prev, commune: undefined }));
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCooldownMessage(null);

    const wilayaLabel = selectedWilaya
      ? `${selectedWilaya.code} - ${selectedWilaya.name}`
      : "";

    const errors = validateOrderFields({
      name,
      phone,
      wilaya: wilayaLabel,
      commune,
    });

    if (hasFieldErrors(errors)) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});

    const elapsedMs = formLoadedAtRef.current
      ? Date.now() - formLoadedAtRef.current
      : 0;

    // Silent drop for automated bots without triggering Meta Purchase
    if (website.trim().length > 0 || elapsedMs < MIN_FILL_TIME_MS) {
      setConfirmation({
        productName: product.name,
        name: name.trim(),
        phone: phone.trim(),
        wilaya: wilayaLabel,
        commune: commune.trim(),
        color: selected?.shade ?? "Standard",
        quantity,
        deliveryLabel: deliveryOption.label,
        deliveryPrice: deliveryOption.price,
        total,
      });
      return;
    }

    // Prevent accidental double-orders / rapid spam from the same browser
    const orderSignature = `${phone.trim()}|${product.slug}|${selected?.shade ?? "Standard"}`;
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
      name: name.trim(),
      phone: phone.trim(),
      wilaya: wilayaLabel,
      commune: commune.trim(),
      color: selected?.shade ?? "Standard",
      quantity,
      deliveryMethod: delivery,
      website,
      elapsedMs,
    });

    lastPayloadRef.current = payloadJson;

    // Only fire Meta Purchase for clean, validated, non-bot orders
    trackPurchase({
      id: product.slug,
      name: product.name,
      variant: selected?.shade,
      quantity,
      value: total,
      currency: "DZD",
    });

    setConfirmation({
      productName: product.name,
      name: name.trim(),
      phone: phone.trim(),
      wilaya: wilayaLabel,
      commune: commune.trim(),
      color: selected?.shade ?? "Standard",
      quantity,
      deliveryLabel: deliveryOption.label,
      deliveryPrice: deliveryOption.price,
      total,
    });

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
    setName("");
    setPhone("");
    setWilayaCode("");
    setCommune("");
    setQuantity(1);
    setDelivery("home");
    setWebsite("");
  };

  const displayImage = selected?.image ?? product.heroImage;
  const displayAlt = selected?.alt ?? product.heroAlt;
  const displayPosition =
    selected?.objectPosition ?? product.heroObjectPosition ?? "50% 50%";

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

        {/* Formulaire de commande directe (mobile-first, 16px inputs) */}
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
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Merci,{" "}
                <span className="text-foreground font-medium">
                  {confirmation.name}
                </span>
                . Nous vous contacterons au{" "}
                <span className="text-foreground font-medium tabular-nums">
                  {confirmation.phone}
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
                  <dt className="text-muted">Produit</dt>
                  <dd className="font-medium text-foreground text-right">
                    {confirmation.productName}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Couleur</dt>
                  <dd className="font-medium text-foreground">
                    {confirmation.color}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Quantité</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {confirmation.quantity}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Adresse</dt>
                  <dd className="font-medium text-foreground text-right">
                    {confirmation.commune}, {confirmation.wilaya}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Livraison</dt>
                  <dd className="font-medium text-foreground tabular-nums text-right">
                    {confirmation.deliveryLabel} (
                    {formatPrice(confirmation.deliveryPrice)})
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pt-2 border-t border-border/70">
                  <dt className="font-medium text-foreground">Total</dt>
                  <dd className="font-semibold text-foreground tabular-nums">
                    {formatPrice(confirmation.total)}
                  </dd>
                </div>
              </dl>

              {/* Réseaux sociaux pour suivre la boutique */}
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
              {/* Invisible honeypot field to catch automated bots */}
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
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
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
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    disabled={quantity >= 20}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-r-full text-foreground hover:bg-surface active:bg-surface disabled:opacity-40 cursor-pointer"
                    aria-label="Augmenter la quantité"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Coordonnées client (validation stricte) */}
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
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Lettres uniquement (ex: Amira Benali)"
                    aria-invalid={Boolean(fieldErrors.name)}
                    className={cn(
                      "h-12 w-full rounded-md border bg-background px-3.5 text-base text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-1",
                      fieldErrors.name
                        ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                        : "border-border focus:border-foreground focus:ring-foreground"
                    )}
                  />
                  {fieldErrors.name && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-red-700"
                    >
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5"
                  >
                    Numéro de téléphone <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="customer-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    placeholder="05 / 06 / 07 — 10 chiffres"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    className={cn(
                      "h-12 w-full rounded-md border bg-background px-3.5 text-base text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-1 tabular-nums",
                      fieldErrors.phone
                        ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                        : "border-border focus:border-foreground focus:ring-foreground"
                    )}
                  />
                  {fieldErrors.phone && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-red-700"
                    >
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                {/* Wilaya (les 58 wilayas d'Algérie) */}
                <div>
                  <label
                    htmlFor="customer-wilaya"
                    className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5"
                  >
                    Wilaya <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <select
                      id="customer-wilaya"
                      name="wilaya"
                      required
                      value={wilayaCode}
                      onChange={(e) => handleWilayaChange(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.wilaya)}
                      className={cn(
                        "h-12 w-full appearance-none rounded-md border bg-background pl-3.5 pr-10 text-base text-foreground focus:outline-none focus:ring-1",
                        fieldErrors.wilaya
                          ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                          : "border-border focus:border-foreground focus:ring-foreground"
                      )}
                    >
                      <option value="">Sélectionnez votre wilaya</option>
                      {WILAYAS.map((w) => (
                        <option key={w.code} value={w.code}>
                          {w.code} - {w.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                    />
                  </div>
                  {fieldErrors.wilaya && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-red-700"
                    >
                      {fieldErrors.wilaya}
                    </p>
                  )}
                </div>

                {/* Commune (s'affiche après sélection de la wilaya) */}
                {selectedWilaya && (
                  <div>
                    <label
                      htmlFor="customer-commune"
                      className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-1.5"
                    >
                      Commune <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                      <select
                        id="customer-commune"
                        name="commune"
                        required
                        value={commune}
                        onChange={(e) => handleCommuneChange(e.target.value)}
                        aria-invalid={Boolean(fieldErrors.commune)}
                        className={cn(
                          "h-12 w-full appearance-none rounded-md border bg-background pl-3.5 pr-10 text-base text-foreground focus:outline-none focus:ring-1",
                          fieldErrors.commune
                            ? "border-red-600 focus:border-red-600 focus:ring-red-600"
                            : "border-border focus:border-foreground focus:ring-foreground"
                        )}
                      >
                        <option value="">
                          Sélectionnez votre commune ({selectedWilaya.name})
                        </option>
                        {selectedWilaya.communes.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                      />
                    </div>
                    {fieldErrors.commune && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-red-700"
                      >
                        {fieldErrors.commune}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Mode de livraison */}
              <div className="mt-5 border-t border-border pt-5">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted mb-2.5">
                  Mode de livraison
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDelivery("home")}
                    aria-pressed={delivery === "home"}
                    className={cn(
                      "flex min-h-14 items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-left transition-colors cursor-pointer",
                      delivery === "home"
                        ? "border-foreground bg-surface ring-1 ring-foreground"
                        : "border-border bg-background hover:border-foreground/40"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Home className="h-4 w-4 shrink-0 text-accent" />
                      <span className="text-xs font-medium text-foreground leading-tight">
                        À domicile
                      </span>
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-foreground whitespace-nowrap">
                      {formatPrice(siteConfig.delivery.home.price)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDelivery("office")}
                    aria-pressed={delivery === "office"}
                    className={cn(
                      "flex min-h-14 items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-left transition-colors cursor-pointer",
                      delivery === "office"
                        ? "border-foreground bg-surface ring-1 ring-foreground"
                        : "border-border bg-background hover:border-foreground/40"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Building2 className="h-4 w-4 shrink-0 text-accent" />
                      <span className="text-xs font-medium text-foreground leading-tight">
                        Au bureau
                      </span>
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-foreground whitespace-nowrap">
                      {formatPrice(siteConfig.delivery.office.price)}
                    </span>
                  </button>
                </div>
              </div>

              {/* Récapitulatif prix */}
              <div className="mt-5 space-y-1.5 rounded-md bg-surface/65 px-4 py-3.5 text-sm">
                <div className="flex justify-between text-muted">
                  <span>
                    {product.name} × {quantity}
                  </span>
                  <span className="tabular-nums">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>{deliveryOption.label}</span>
                  <span className="tabular-nums">
                    {formatPrice(deliveryOption.price)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-foreground">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(total)}</span>
                </div>
              </div>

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
                className="mt-4 inline-flex h-13 w-full items-center justify-center rounded-full bg-foreground text-xs font-medium uppercase tracking-[0.16em] text-background transition-colors hover:bg-foreground/85 active:bg-foreground/80 cursor-pointer"
              >
                Commander · {formatPrice(total)}
              </button>

              <p className="mt-2.5 text-center text-[11px] text-muted">
                Paiement à la livraison · Confirmation par téléphone avant envoi.
              </p>
            </form>
          )}
        </div>

        {/* Description produit : sous le formulaire sur mobile, sous la galerie sur desktop */}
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
