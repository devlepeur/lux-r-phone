import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  activitiesTable,
  adminEmail,
  complaintsTable,
  contactTable,
  ordersTable,
  productsTable,
  supabaseConfigMessage,
  supabase,
} from "./lib/supabase";

type Product = {
  id: number;
  name: string;
  description: string;
  price_eur: number;
  stock: number;
  is_active: boolean;
};

type Order = {
  id: number;
  customer_email: string;
  product_name: string;
  quantity: number;
  total_price_eur: number;
  status: "pending" | "confirmed" | "rejected";
  created_at: string;
};

type Complaint = {
  id: number;
  customer_email: string;
  subject: string;
  message: string;
  status: "open" | "resolved";
  created_at: string;
};

type Activity = {
  id: number;
  actor_email: string;
  action: string;
  details: string;
  created_at: string;
};

type DbDiagnostic = {
  label: string;
  ok: boolean;
  detail: string;
};

type CrudTestResult = {
  label: string;
  ok: boolean;
  detail: string;
};

type UserProfile = {
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  wilaya: string;
};

// Use the exact scene file provided by the user.
const sceneUrl = "https://prod.spline.design/1WVXC0jVK3-SKLvJ/scene.splinecode";

const algeriaWilayas = [
  "Adrar",
  "Chlef",
  "Laghouat",
  "Oum El Bouaghi",
  "Batna",
  "Bejaia",
  "Biskra",
  "Bechar",
  "Blida",
  "Bouira",
  "Tamanrasset",
  "Tebessa",
  "Tlemcen",
  "Tiaret",
  "Tizi Ouzou",
  "Alger",
  "Djelfa",
  "Jijel",
  "Setif",
  "Saida",
  "Skikda",
  "Sidi Bel Abbes",
  "Annaba",
  "Guelma",
  "Constantine",
  "Medea",
  "Mostaganem",
  "M'Sila",
  "Mascara",
  "Ouargla",
  "Oran",
  "El Bayadh",
  "Illizi",
  "Bordj Bou Arreridj",
  "Boumerdes",
  "El Tarf",
  "Tindouf",
  "Tissemsilt",
  "El Oued",
  "Khenchela",
  "Souk Ahras",
  "Tipaza",
  "Mila",
  "Ain Defla",
  "Naama",
  "Ain Temouchent",
  "Ghardaia",
  "Relizane",
  "Timimoun",
  "Bordj Badji Mokhtar",
  "Ouled Djellal",
  "Beni Abbes",
  "In Salah",
  "In Guezzam",
  "Touggourt",
  "Djanet",
  "El M'Ghair",
  "El Menia",
] as const;

const formatSupabaseError = (message: string) => {
  const raw = message.toLowerCase();
  if (raw.includes("rate limit")) {
    return "Inscription temporairement indisponible cote Supabase. Passe sur Login maintenant, ou active le mode inscription rapide dans Supabase (desactiver la confirmation email en dev).";
  }
  if (raw.includes("email address") && raw.includes("invalid")) {
    return "Email invalide. Saisis un email simple (ex: nom@gmail.com) sans espace ni guillemets.";
  }
  if (raw.includes("invalid api key") || raw.includes("jwt") || raw.includes("apikey")) {
    return "Cle Supabase invalide. Verifie VITE_SUPABASE_ANON_KEY dans .env.local puis redemarre npm run dev.";
  }
  if (raw.includes("failed to fetch") || raw.includes("network") || raw.includes("fetch")) {
    return "Connexion reseau vers Supabase impossible. Verifie internet, URL projet et pare-feu.";
  }
  if (raw.includes("relation") && raw.includes("does not exist")) {
    return "Table Supabase manquante. Execute le script SQL complet dans Supabase SQL Editor.";
  }
  return message;
};

const isRateLimitError = (message: string) => {
  const raw = message.toLowerCase();
  return (
    raw.includes("rate limit") ||
    raw.includes("too many requests") ||
    raw.includes("over_email_send_rate_limit") ||
    raw.includes("security purposes") ||
    raw.includes("retry after")
  );
};

const isMissingBypassFunctionError = (message: string) => {
  const raw = message.toLowerCase();
  return raw.includes("register_phone_user") && (raw.includes("does not exist") || raw.includes("function"));
};

const formatPrice = (value: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);

const normalizePhone = (value: string) => value.replace(/\s+/g, "").replace(/[^\d+]/g, "");
const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ");
const normalizeEmail = (value: string) => value.trim().replace(/^['\"]+|['\"]+$/g, "").toLowerCase();
const authEmailFromPhone = (phone: string) => `${normalizePhone(phone)}@luxrphone.app`;
const isBossIdentity = (firstName: string, lastName: string) =>
  normalizeName(firstName).toLowerCase() === "ryadzoro" && normalizeName(lastName).toLowerCase() === "ryadzoro";

function SplineFullscreen({
  scene,
  onStateChange,
}: {
  scene: string;
  onStateChange?: (state: "loading" | "ready" | "error") => void;
}) {
  const viewerRef = useRef<HTMLElement | null>(null);
  const [viewerState, setViewerState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    setViewerState("loading");
    onStateChange?.("loading");
    const timeout = window.setTimeout(() => {
      setViewerState((prev) => {
        if (prev === "loading") {
          onStateChange?.("error");
          return "error";
        }
        return prev;
      });
    }, 12000);

    const viewer = viewerRef.current;
    if (!viewer) {
      return () => {
        window.clearTimeout(timeout);
      };
    }

    const handleLoadComplete = () => {
      setViewerState("ready");
      onStateChange?.("ready");
    };

    const handleLoadStart = () => {
      setViewerState("loading");
      onStateChange?.("loading");
    };

    const handleContextLoss = () => {
      setViewerState("error");
      onStateChange?.("error");
    };

    viewer.addEventListener("load-start", handleLoadStart);
    viewer.addEventListener("load-complete", handleLoadComplete);
    viewer.addEventListener("context-loss", handleContextLoss);

    // Some viewer builds render the watermark inside shadow DOM.
    // Keep removing it while the scene boots to guarantee it's hidden.
    const hideLogo = () => {
      const maybeWithShadow = viewer as HTMLElement & { shadowRoot?: ShadowRoot | null };
      const root = maybeWithShadow.shadowRoot;
      if (!root) {
        return;
      }

      const logoCandidates = root.querySelectorAll(
        "#logo, [part='logo'], [class*='logo'], [id*='logo'], a[href*='spline.design']",
      );
      logoCandidates.forEach((node) => {
        if (node instanceof HTMLElement) {
          node.style.display = "none";
          node.style.visibility = "hidden";
          node.style.opacity = "0";
          node.style.pointerEvents = "none";
        }
      });
    };

    hideLogo();
    const logoInterval = window.setInterval(hideLogo, 300);
    const logoTimeout = window.setTimeout(() => {
      window.clearInterval(logoInterval);
    }, 20000);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(logoInterval);
      window.clearTimeout(logoTimeout);
      viewer.removeEventListener("load-start", handleLoadStart);
      viewer.removeEventListener("load-complete", handleLoadComplete);
      viewer.removeEventListener("context-loss", handleContextLoss);
    };
  }, [scene, onStateChange]);

  return (
    <div className="absolute inset-0 z-0 bg-[#0b0b0d]">
      <spline-viewer
        ref={viewerRef}
        key={scene}
        loading="eager"
        logo={false}
        events-target="global"
        url={scene}
        className="lux-spline-viewer block h-full w-full"
      />

      {viewerState === "error" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-sm text-white/85">
          <p>Animation indisponible. Verifie WebGL (Chrome/Edge + acceleration materielle).</p>
          <a
            href={scene}
            target="_blank"
            rel="noreferrer"
            className="pointer-events-auto border border-white/50 px-4 py-2 text-[11px] uppercase tracking-[0.2em] text-white transition hover:bg-white hover:text-black"
          >
            Ouvrir la scene directement
          </a>
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  const isSupabaseReady = useMemo(() => Boolean(supabase), []);
  const [user, setUser] = useState<User | null>(null);
  const [showAuthPanel, setShowAuthPanel] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({
    phone: "",
    password: "",
    confirmPassword: "",
    firstName: "",
    lastName: "",
    wilaya: "",
  });
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [authMessage, setAuthMessage] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [qtyByProduct, setQtyByProduct] = useState<Record<number, number>>({});
  const [orderMessage, setOrderMessage] = useState("");

  const [contactForm, setContactForm] = useState({ fullName: "", email: "", message: "" });
  const [contactState, setContactState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [contactMessage, setContactMessage] = useState("");

  const [complaintForm, setComplaintForm] = useState({ subject: "", message: "" });
  const [complaintMessage, setComplaintMessage] = useState("");

  const [bossOpen, setBossOpen] = useState(false);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminComplaints, setAdminComplaints] = useState<Complaint[]>([]);
  const [adminActivities, setAdminActivities] = useState<Activity[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminMessage, setAdminMessage] = useState("");
  const [dbDiagnostics, setDbDiagnostics] = useState<DbDiagnostic[]>([]);
  const [diagLoading, setDiagLoading] = useState(false);
  const [crudTests, setCrudTests] = useState<CrudTestResult[]>([]);
  const [crudLoading, setCrudLoading] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: "", description: "", price: "", stock: "" });
  const [stockByProduct, setStockByProduct] = useState<Record<number, string>>({});
  const [splineState, setSplineState] = useState<"loading" | "ready" | "error">("loading");
  const [heroLoaderProgress, setHeroLoaderProgress] = useState(0);
  const [showHeroLoader, setShowHeroLoader] = useState(true);
  const navItems = [
    { label: "Accueil", href: "#accueil" },
    { label: "Boutique", href: "#boutique" },
    { label: "Collection", href: "#collection" },
    { label: "Contact", href: "#contact" },
  ];

  const isAdmin = currentProfile ? isBossIdentity(currentProfile.first_name, currentProfile.last_name) : false;
  const userRecordEmail = currentProfile?.email ?? user?.email ?? null;
  const userDisplayLabel = currentProfile
    ? `${currentProfile.first_name} ${currentProfile.last_name}`.trim()
    : user?.email ?? "Client";

  useEffect(() => {
    setShowHeroLoader(true);
    setHeroLoaderProgress(0);
    const interval = window.setInterval(() => {
      setHeroLoaderProgress((prev) => Math.min(100, prev + 1));
    }, 24);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!showHeroLoader) {
      return;
    }

    if (heroLoaderProgress < 100) {
      return;
    }

    if (splineState === "loading") {
      return;
    }

    const revealTimeout = window.setTimeout(() => {
      setShowHeroLoader(false);
    }, 220);

    return () => {
      window.clearTimeout(revealTimeout);
    };
  }, [heroLoaderProgress, splineState, showHeroLoader]);

  useEffect(() => {
    if (!showHeroLoader) {
      return;
    }

    // Fail-safe: never keep the loading page forever if WebGL stalls.
    const forceRevealTimeout = window.setTimeout(() => {
      setShowHeroLoader(false);
    }, 9000);

    return () => {
      window.clearTimeout(forceRevealTimeout);
    };
  }, [showHeroLoader]);

  const loadProducts = async () => {
    if (!supabase || !isSupabaseReady) {
      setProducts([]);
      setProductsError(supabaseConfigMessage || "Connexion base indisponible.");
      return;
    }

    setProductsLoading(true);
    setProductsError("");
    const { data, error } = await supabase
      .from(productsTable)
      .select("id,name,description,price_eur,stock,is_active")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (!error && data && data.length > 0) {
      setProducts(data as Product[]);
    } else if (!error && data && data.length === 0) {
      setProducts([]);
    } else {
      setProducts([]);
      setProductsError(error ? formatSupabaseError(error.message) : "Erreur de lecture produits.");
    }
    setProductsLoading(false);
  };

  const loadBossData = async () => {
    if (!supabase || !isAdmin) {
      return;
    }

    setAdminLoading(true);
    const [ordersRes, complaintsRes, activitiesRes] = await Promise.all([
      supabase
        .from(ordersTable)
        .select("id,customer_email,product_name,quantity,total_price_eur,status,created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from(complaintsTable)
        .select("id,customer_email,subject,message,status,created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from(activitiesTable)
        .select("id,actor_email,action,details,created_at")
        .order("created_at", { ascending: false })
        .limit(80),
    ]);

    if (!ordersRes.error && ordersRes.data) {
      setAdminOrders(ordersRes.data as Order[]);
    }
    if (!complaintsRes.error && complaintsRes.data) {
      setAdminComplaints(complaintsRes.data as Complaint[]);
    }
    if (!activitiesRes.error && activitiesRes.data) {
      setAdminActivities(activitiesRes.data as Activity[]);
    }
    setAdminLoading(false);
  };

  const logActivity = async (action: string, details: string) => {
    if (!supabase || !user) {
      return;
    }

    await supabase.from(activitiesTable).insert({
      actor_id: user.id,
      actor_email: user.email,
      action,
      details,
    });
  };

  const upsertUserProfile = async (payload: {
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
    wilaya: string;
  }) => {
    if (!supabase) {
      return { error: { message: "Supabase non configure." } };
    }

    const cleanedPhone = normalizePhone(payload.phone);

    return supabase.from("user_profiles").upsert(
      {
        user_id: payload.userId,
        email: normalizeEmail(payload.email),
        first_name: normalizeName(payload.firstName),
        last_name: normalizeName(payload.lastName),
        phone: cleanedPhone,
        wilaya: payload.wilaya,
      },
      { onConflict: "user_id" },
    );
  };

  const loadCurrentProfile = async (userId: string) => {
    if (!supabase) {
      return;
    }

    const { data } = await supabase
      .from("user_profiles")
      .select("user_id,email,first_name,last_name,phone,wilaya")
      .eq("user_id", userId)
      .maybeSingle();

    setCurrentProfile((data as UserProfile | null) ?? null);
  };

  useEffect(() => {
    loadProducts();
  }, [isSupabaseReady]);

  useEffect(() => {
    if (!supabase || !isSupabaseReady) {
      return;
    }

    const client = supabase;

    // Keep catalogue synced with DB changes in real time.
    const channel = client
      .channel("products-live")
      .on("postgres_changes", { event: "*", schema: "public", table: productsTable }, () => {
        loadProducts();
      })
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [isSupabaseReady]);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        void loadCurrentProfile(sessionUser.id);
      } else {
        setCurrentProfile(null);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        void loadCurrentProfile(sessionUser.id);
      } else {
        setCurrentProfile(null);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isAdmin && bossOpen) {
      loadBossData();
    }
  }, [isAdmin, bossOpen]);

  const handleAuthSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (authLoading) {
      return;
    }

    if (!supabase || !isSupabaseReady) {
      setAuthMessage(supabaseConfigMessage || "Supabase non configure.");
      return;
    }

    setAuthLoading(true);
    setAuthMessage("");

    const phone = normalizePhone(authForm.phone);
    if (phone.length < 8) {
      setAuthMessage("Numero de telephone invalide.");
      setAuthLoading(false);
      return;
    }

    const defaultAuthEmail = authEmailFromPhone(phone);

    if (authMode === "login") {
      const loginCandidates = Array.from(new Set([defaultAuthEmail, adminEmail]));
      let loginErrorMessage = "";

      for (const candidateEmail of loginCandidates) {
        const { error } = await supabase.auth.signInWithPassword({
          email: candidateEmail,
          password: authForm.password,
        });

        if (!error) {
          setAuthMessage("Connexion reussie.");
          setShowAuthPanel(false);
          setAuthLoading(false);
          return;
        }

        loginErrorMessage = error.message;
      }

      setAuthMessage(`Erreur login: ${formatSupabaseError(loginErrorMessage || "Identifiants invalides")}`);
      setAuthLoading(false);
      return;
    }

    const firstName = normalizeName(authForm.firstName);
    const lastName = normalizeName(authForm.lastName);
    const authEmail = isBossIdentity(firstName, lastName) ? adminEmail : defaultAuthEmail;
    const profileEmail = normalizeEmail(authEmail);

    if (!firstName || !lastName || !authForm.wilaya) {
      setAuthMessage("Pour creer un compte, complete: nom, prenom, numero de tel et wilaya.");
      setAuthLoading(false);
      return;
    }

    if (authForm.password.length < 6) {
      setAuthMessage("Le mot de passe doit contenir au moins 6 caracteres.");
      setAuthLoading(false);
      return;
    }

    if (authForm.password !== authForm.confirmPassword) {
      setAuthMessage("La confirmation du mot de passe ne correspond pas.");
      setAuthLoading(false);
      return;
    }

    const profilePayload = {
      email: profileEmail,
      firstName,
      lastName,
      phone,
      wilaya: authForm.wilaya,
    };

    // Try login first in case account already exists for this phone.
    const { data: existingLoginData, error: existingLoginError } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password: authForm.password,
    });

    if (!existingLoginError && existingLoginData.user) {
      await upsertUserProfile({ userId: existingLoginData.user.id, ...profilePayload });
      await loadCurrentProfile(existingLoginData.user.id);
      setAuthMessage("Compte deja actif. Connexion reussie.");
      setShowAuthPanel(false);
      setAuthLoading(false);
      return;
    }

    const existingLoginRaw = (existingLoginError?.message || "").toLowerCase();
    const canContinueToSignup =
      !existingLoginError ||
      existingLoginRaw.includes("invalid login credentials") ||
      existingLoginRaw.includes("invalid credentials") ||
      existingLoginRaw.includes("email not confirmed") ||
      existingLoginRaw.includes("user not found");

    if (!canContinueToSignup && existingLoginError) {
      setAuthMessage(`Erreur login: ${formatSupabaseError(existingLoginError.message)}`);
      setAuthLoading(false);
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: authEmail,
      password: authForm.password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
          phone,
          wilaya: authForm.wilaya,
          full_name: `${firstName} ${lastName}`,
        },
      },
    });

    if (error) {
      if (isRateLimitError(error.message)) {
        // Fallback path: use DB function to create auth user directly when GoTrue email quota is hit.
        const { error: bypassError } = await supabase.rpc("register_phone_user", {
          p_email: authEmail,
          p_password: authForm.password,
          p_first_name: firstName,
          p_last_name: lastName,
          p_phone: phone,
          p_wilaya: authForm.wilaya,
        });

        if (bypassError) {
          if (isMissingBypassFunctionError(bypassError.message)) {
            setAuthMessage(
              "Mode inscription rapide non active. Ajoute la fonction SQL register_phone_user puis reessaie.",
            );
          } else {
            setAuthMessage(`Erreur creation compte: ${formatSupabaseError(bypassError.message)}`);
          }
          setAuthLoading(false);
          return;
        }

        const { data: forcedLoginData, error: forcedLoginError } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authForm.password,
        });

        if (forcedLoginError || !forcedLoginData.user) {
          setAuthMode("login");
          setAuthMessage(
            `Compte cree, mais connexion automatique impossible: ${formatSupabaseError(
              forcedLoginError?.message || "Erreur inconnue",
            )}`,
          );
          setAuthLoading(false);
          return;
        }

        await loadCurrentProfile(forcedLoginData.user.id);
        setAuthMessage("Compte cree et connecte.");
        setShowAuthPanel(false);
        setAuthForm({ phone: "", password: "", confirmPassword: "", firstName: "", lastName: "", wilaya: "" });
        setAuthLoading(false);
        return;
      }
      setAuthMessage(`Erreur creation compte: ${formatSupabaseError(error.message)}`);
      setAuthLoading(false);
      return;
    }

    const maybeExistingUser = data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
    if (maybeExistingUser) {
      setAuthMode("login");
      setAuthMessage("Ce numero existe deja. Passe sur Login pour te connecter.");
      setAuthLoading(false);
      return;
    }

    if (data.user) {
      await upsertUserProfile({ userId: data.user.id, ...profilePayload });
      await loadCurrentProfile(data.user.id);
    }

    if (data.session) {
      setAuthMessage("Compte cree et connecte.");
      setShowAuthPanel(false);
    } else {
      setAuthMode("login");
      setAuthMessage("Compte cree. Connecte-toi maintenant avec numero + mot de passe.");
    }

    setAuthForm({ phone: "", password: "", confirmPassword: "", firstName: "", lastName: "", wilaya: "" });
    setAuthLoading(false);
  };

  const runDbDiagnostics = async () => {
    if (!supabase || !user || !isAdmin) {
      setDbDiagnostics([
        { label: "Pre-check", ok: false, detail: "Connecte-toi en admin pour lancer les tests base." },
      ]);
      return;
    }

    const client = supabase;

    setDiagLoading(true);
    setDbDiagnostics([]);

    const checks: DbDiagnostic[] = [];

    const runCheck = async (label: string, fn: () => Promise<{ error: { message: string } | null }>) => {
      try {
        const { error } = await fn();
        checks.push({
          label,
          ok: !error,
          detail: error ? formatSupabaseError(error.message) : "OK",
        });
      } catch {
        checks.push({ label, ok: false, detail: "Erreur reseau ou timeout." });
      }
    };

    await runCheck("Connexion Auth", async () => {
      const { error } = await client.auth.getUser();
      return { error };
    });

    await runCheck("Lecture produits", async () => {
      const { error } = await client.from(productsTable).select("id", { count: "exact", head: true });
      return { error };
    });

    await runCheck("Lecture commandes", async () => {
      const { error } = await client.from(ordersTable).select("id", { count: "exact", head: true });
      return { error };
    });

    await runCheck("Lecture contacts", async () => {
      const { error } = await client.from(contactTable).select("id", { count: "exact", head: true });
      return { error };
    });

    await runCheck("Lecture plaintes", async () => {
      const { error } = await client.from(complaintsTable).select("id", { count: "exact", head: true });
      return { error };
    });

    await runCheck("Lecture activites", async () => {
      const { error } = await client.from(activitiesTable).select("id", { count: "exact", head: true });
      return { error };
    });

    await runCheck("Lecture profils users", async () => {
      const { error } = await client.from("user_profiles").select("user_id", { count: "exact", head: true });
      return { error };
    });

    // No-op update to validate admin write permission without changing business data.
    await runCheck("Permission modification produit", async () => {
      const firstProduct = products[0];
      if (!firstProduct) {
        return { error: null };
      }
      const { error } = await client.from(productsTable).update({ stock: firstProduct.stock }).eq("id", firstProduct.id);
      return { error };
    });

    setDbDiagnostics(checks);
    setDiagLoading(false);
  };

  const runCrudTests = async () => {
    if (!supabase || !user || !isAdmin) {
      setCrudTests([{ label: "Pre-check", ok: false, detail: "Connecte-toi en admin pour lancer les tests CRUD." }]);
      return;
    }

    setCrudLoading(true);
    setCrudTests([]);

    const results: CrudTestResult[] = [];
    const addResult = (label: string, ok: boolean, detail: string) => {
      results.push({ label, ok, detail });
    };

    const testStamp = Date.now();
    const testProductName = `TEST-LXR-${testStamp}`;
    const fallbackAdminPhone = currentProfile?.phone || "0555000000";
    const fallbackAdminEmail = userRecordEmail || authEmailFromPhone(fallbackAdminPhone);
    let testProductId: number | null = null;
    let testOrderId: number | null = null;
    let testComplaintId: number | null = null;

    try {
      const { data: profileData, error: profileError } = await supabase.from("user_profiles").upsert(
        {
          user_id: user.id,
          email: fallbackAdminEmail,
          first_name: currentProfile?.first_name || "ryadzoro",
          last_name: currentProfile?.last_name || "ryadzoro",
          phone: fallbackAdminPhone,
          wilaya: currentProfile?.wilaya || "Alger",
        },
        { onConflict: "user_id" },
      );
      addResult("User profile upsert", !profileError, profileError ? formatSupabaseError(profileError.message) : "OK");
      void profileData;

      const { data: insertedProduct, error: productInsertError } = await supabase
        .from(productsTable)
        .insert({
          name: testProductName,
          description: "Produit test CRUD",
          price_eur: 1,
          stock: 2,
          is_active: false,
          created_by: user.id,
        })
        .select("id")
        .single();

      if (productInsertError || !insertedProduct) {
        addResult(
          "Produit insert",
          false,
          productInsertError ? formatSupabaseError(productInsertError.message) : "Insert produit impossible.",
        );
      } else {
        testProductId = insertedProduct.id as number;
        addResult("Produit insert", true, `Produit test #${testProductId}`);

        const { error: productUpdateError } = await supabase.from(productsTable).update({ stock: 5 }).eq("id", testProductId);
        addResult("Produit update", !productUpdateError, productUpdateError ? formatSupabaseError(productUpdateError.message) : "OK");

        const { data: insertedOrder, error: orderInsertError } = await supabase
          .from(ordersTable)
          .insert({
            user_id: user.id,
            customer_email: fallbackAdminEmail,
            product_id: testProductId,
            product_name: testProductName,
            quantity: 1,
            unit_price_eur: 1,
            total_price_eur: 1,
            status: "pending",
          })
          .select("id")
          .single();

        if (orderInsertError || !insertedOrder) {
          addResult(
            "Commande insert",
            false,
            orderInsertError ? formatSupabaseError(orderInsertError.message) : "Insert commande impossible.",
          );
        } else {
          testOrderId = insertedOrder.id as number;
          addResult("Commande insert", true, `Commande test #${testOrderId}`);

          const { error: orderUpdateError } = await supabase
            .from(ordersTable)
            .update({ status: "rejected" })
            .eq("id", testOrderId);
          addResult("Commande update", !orderUpdateError, orderUpdateError ? formatSupabaseError(orderUpdateError.message) : "OK");
        }

        const { data: insertedComplaint, error: complaintInsertError } = await supabase
          .from(complaintsTable)
          .insert({
            user_id: user.id,
            customer_email: fallbackAdminEmail,
            subject: `Test plainte ${testStamp}`,
            message: "Test automatique CRUD.",
            status: "open",
          })
          .select("id")
          .single();

        if (complaintInsertError || !insertedComplaint) {
          addResult(
            "Plainte insert",
            false,
            complaintInsertError ? formatSupabaseError(complaintInsertError.message) : "Insert plainte impossible.",
          );
        } else {
          testComplaintId = insertedComplaint.id as number;
          addResult("Plainte insert", true, `Plainte test #${testComplaintId}`);
          const { error: complaintUpdateError } = await supabase
            .from(complaintsTable)
            .update({ status: "resolved" })
            .eq("id", testComplaintId);
          addResult(
            "Plainte update",
            !complaintUpdateError,
            complaintUpdateError ? formatSupabaseError(complaintUpdateError.message) : "OK",
          );
        }

        const { error: contactInsertError } = await supabase.from(contactTable).insert({
          full_name: "Test Auto",
          email: fallbackAdminEmail,
          message: `Test contact ${testStamp}`,
        });
        addResult("Contact insert", !contactInsertError, contactInsertError ? formatSupabaseError(contactInsertError.message) : "OK");

        const { error: productDeleteError } = await supabase.from(productsTable).delete().eq("id", testProductId);
        addResult("Produit delete", !productDeleteError, productDeleteError ? formatSupabaseError(productDeleteError.message) : "OK");
      }
    } catch {
      addResult("Global", false, "Erreur reseau pendant les tests CRUD.");
    }

    setCrudTests(results);
    setCrudLoading(false);
  };

  const handleSignOut = async () => {
    if (!supabase) {
      return;
    }
    await supabase.auth.signOut();
    setBossOpen(false);
    setOrderMessage("Deconnecte.");
  };

  const handleOrder = async (product: Product) => {
    if (!supabase || !isSupabaseReady) {
      setOrderMessage(supabaseConfigMessage || "Configuration base manquante.");
      return;
    }

    if (!user) {
      setShowAuthPanel(true);
      setAuthMode("login");
      setOrderMessage("Pour passer une commande, connecte-toi ou cree un compte.");
      return;
    }

    const quantity = qtyByProduct[product.id] && qtyByProduct[product.id] > 0 ? qtyByProduct[product.id] : 1;
    if (quantity > product.stock) {
      setOrderMessage("Stock insuffisant pour cette quantite.");
      return;
    }

    if (!userRecordEmail) {
      setOrderMessage("Profil incomplet. Reconnecte-toi puis reessaie.");
      return;
    }

    const total = quantity * product.price_eur;

    const { error } = await supabase.from(ordersTable).insert({
      user_id: user.id,
      customer_email: userRecordEmail,
      product_id: product.id,
      product_name: product.name,
      quantity,
      unit_price_eur: product.price_eur,
      total_price_eur: total,
      status: "pending",
    });

    if (error) {
      setOrderMessage(`Erreur commande: ${formatSupabaseError(error.message)}`);
      return;
    }

    setOrderMessage(`Commande envoyee pour ${product.name}. En attente de validation.`);
    await logActivity("order_created", `Commande creee: ${product.name} x${quantity}`);
    await loadProducts();
    if (isAdmin && bossOpen) {
      loadBossData();
    }
  };

  const handleContactSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isSupabaseReady || !supabase) {
      setContactState("error");
      setContactMessage(supabaseConfigMessage || "Connexion base manquante.");
      return;
    }

    setContactState("sending");
    setContactMessage("Envoi en cours...");

    const { error } = await supabase.from(contactTable).insert({
      full_name: contactForm.fullName,
      email: contactForm.email,
      message: contactForm.message,
    });

    if (error) {
      setContactState("error");
      setContactMessage(`Erreur Supabase: ${formatSupabaseError(error.message)}`);
      return;
    }

    setContactState("success");
    setContactMessage("Message envoye. Notre equipe te recontacte rapidement.");
    setContactForm({ fullName: "", email: "", message: "" });
  };

  const handleComplaintSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!supabase || !isSupabaseReady) {
      setComplaintMessage(supabaseConfigMessage || "Base non configuree.");
      return;
    }

    const reporterEmail = userRecordEmail ?? contactForm.email.trim();
    if (!reporterEmail) {
      setComplaintMessage("Ajoute ton email dans le formulaire Contact ou connecte-toi avant d'envoyer une plainte.");
      return;
    }

    const { error } = await supabase.from(complaintsTable).insert({
      user_id: user?.id ?? null,
      customer_email: reporterEmail,
      subject: complaintForm.subject,
      message: complaintForm.message,
      status: "open",
    });

    if (error) {
      setComplaintMessage(`Erreur plainte: ${formatSupabaseError(error.message)}`);
      return;
    }

    setComplaintMessage("Plainte envoyee. Notre equipe suit ta demande.");
    setComplaintForm({ subject: "", message: "" });
    await logActivity("complaint_created", "Nouvelle plainte client");
    if (isAdmin && bossOpen) {
      loadBossData();
    }
  };

  const handleAddProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !isAdmin) {
      return;
    }

    const price = Number(newProduct.price);
    const stock = Number(newProduct.stock);
    if (!newProduct.name || !newProduct.description || Number.isNaN(price) || Number.isNaN(stock)) {
      setAdminMessage("Produit invalide. Verifie nom, description, prix et stock.");
      return;
    }

    const { error } = await supabase.from(productsTable).insert({
      name: newProduct.name,
      description: newProduct.description,
      price_eur: price,
      stock,
      is_active: true,
      created_by: user?.id,
    });

    if (error) {
      setAdminMessage(`Erreur ajout produit: ${error.message}`);
      return;
    }

    setAdminMessage("Produit ajoute avec succes.");
    setNewProduct({ name: "", description: "", price: "", stock: "" });
    await logActivity("product_added", `Produit ajoute: ${newProduct.name}`);
    await loadProducts();
    await loadBossData();
  };

  const handleStockUpdate = async (productId: number) => {
    if (!supabase || !isAdmin) {
      return;
    }

    const rawStock = stockByProduct[productId];
    const newStock = Number(rawStock);
    if (Number.isNaN(newStock)) {
      setAdminMessage("Stock invalide.");
      return;
    }

    const { error } = await supabase.from(productsTable).update({ stock: newStock }).eq("id", productId);
    if (error) {
      setAdminMessage(`Erreur stock: ${error.message}`);
      return;
    }

    setAdminMessage("Stock mis a jour.");
    await logActivity("stock_updated", `Stock modifie sur produit #${productId}: ${newStock}`);
    await loadProducts();
  };

  const handleOrderStatus = async (orderId: number, status: "confirmed" | "rejected") => {
    if (!supabase || !isAdmin) {
      return;
    }

    const { error } = await supabase.from(ordersTable).update({ status }).eq("id", orderId);
    if (error) {
      setAdminMessage(`Erreur statut commande: ${error.message}`);
      return;
    }

    setAdminMessage(`Commande ${status === "confirmed" ? "confirmee" : "refusee"}.`);
    await logActivity("order_status_changed", `Commande #${orderId} -> ${status}`);
    await loadBossData();
  };

  const handleComplaintStatus = async (complaintId: number, status: "resolved") => {
    if (!supabase || !isAdmin) {
      return;
    }

    const { error } = await supabase.from(complaintsTable).update({ status }).eq("id", complaintId);
    if (error) {
      setAdminMessage(`Erreur maj plainte: ${error.message}`);
      return;
    }

    setAdminMessage("Plainte marquee comme resolue.");
    await logActivity("complaint_resolved", `Plainte #${complaintId} resolue`);
    await loadBossData();
  };

  return (
    <main className="bg-white text-black">
      <section id="accueil" className="relative h-[100dvh] min-h-[100dvh] overflow-hidden border-b border-black/10 bg-white">
        <SplineFullscreen scene={sceneUrl} onStateChange={setSplineState} />
        <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-black/45 via-black/20 to-transparent" />

        {showHeroLoader ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#050507] px-6 text-white">
            <div className="w-full max-w-md text-center">
              <p className="text-xs uppercase tracking-[0.36em] text-white/70">LUX-<span className="text-[#cba64b]">R</span>-PHONE</p>
              <p className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Initialisation Experience</p>
              <div className="mt-8 h-2 w-full overflow-hidden rounded-full border border-white/20 bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#cba64b] via-white to-[#cba64b] transition-[width] duration-150"
                  style={{ width: `${heroLoaderProgress}%` }}
                />
              </div>
              <p className="mt-3 text-sm tracking-[0.18em] text-white/80">{heroLoaderProgress}%</p>
            </div>
          </div>
        ) : null}

        <div className="absolute inset-x-0 top-0 z-20">
          <header className="border-b border-white/25 bg-white/88 px-6 py-4 md:px-12 lg:px-20">
            <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-6">
              <a href="#accueil" className="text-xl font-semibold tracking-tight sm:text-2xl">
                LUX-<span className="text-[#cba64b]">R</span>-PHONE
              </a>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowAuthPanel(true)}
                  className="pointer-events-auto border border-black/20 px-4 py-2 text-xs uppercase tracking-[0.18em] transition hover:bg-black hover:text-white"
                >
                  {user ? "Mon Compte" : "Login"}
                </button>
                {user ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="pointer-events-auto border border-black/20 px-4 py-2 text-xs uppercase tracking-[0.18em] transition hover:bg-black hover:text-white"
                  >
                    Logout
                  </button>
                ) : null}
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setBossOpen((prev) => !prev)}
                    className="pointer-events-auto border border-[#cba64b] bg-[#cba64b]/10 px-4 py-2 text-xs uppercase tracking-[0.18em] text-black transition hover:bg-[#cba64b]"
                  >
                    BOSS
                  </button>
                ) : null}
              </div>
            </div>
          </header>

          <div className="flex justify-center px-6 pt-2">
            <nav className="pointer-events-auto flex w-full max-w-5xl flex-wrap items-center justify-center gap-3">
              {navItems.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="lux-nav-btn group relative overflow-hidden rounded-2xl border border-black/25 bg-white/90 px-6 py-3 text-center text-xs font-medium uppercase tracking-[0.2em] text-black shadow-[0_8px_30px_rgba(0,0,0,0.08)] transition hover:-translate-y-0.5 hover:border-black hover:bg-black hover:text-white"
                >
                  <span className="relative z-10">{item.label}</span>
                  <span className="lux-nav-btn__sheen pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/80 to-transparent" />
                  <span className="pointer-events-none absolute inset-x-4 bottom-1 h-px bg-black/45 transition group-hover:bg-[#cba64b]" />
                </a>
              ))}
            </nav>
          </div>
        </div>

        <div className="pointer-events-none relative z-20 flex h-[100dvh] items-center px-6 md:px-12 lg:px-20">
          <div className="max-w-3xl pt-28 text-white md:pt-20">
            <p className="text-sm uppercase tracking-[0.25em] text-white/80">Smartphones d exception</p>
            <h1 className="mt-4 text-4xl font-semibold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
              Le futur entre vos mains.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/85 sm:text-xl">
              Nouvelle page d accueil 100% rebuild, animee par ta scene Spline officielle.
            </p>
            <p className="mt-3 text-sm text-white/75">
              {user ? `Connecte en tant que ${userDisplayLabel}` : "Visiteur: acces complet au catalogue. Login requis pour commander."}
            </p>
          </div>
        </div>
      </section>

      <section id="boutique" className="px-6 py-20 md:px-12 lg:px-20">
        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Boutique</h2>
        <p className="mt-3 max-w-2xl text-black/70">Tout le monde peut voir les articles. La commande exige un compte client.</p>

        <div className="mt-12 border-t border-black/15">
          {productsError ? <p className="py-4 text-sm text-red-600">Erreur produits DB: {productsError}</p> : null}
          {productsLoading ? <p className="py-8 text-sm text-black/70">Chargement des produits...</p> : null}

          {!productsLoading && products.length === 0 ? (
            <p className="py-8 text-sm text-black/70">Aucun produit actif pour le moment.</p>
          ) : null}

          {products.map((product) => (
            <div
              key={product.id}
              className="grid gap-5 border-b border-black/15 py-8 md:grid-cols-[1.2fr_2fr_auto_auto] md:items-center md:gap-6"
            >
              <div>
                <p className="text-lg font-medium">{product.name}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-black/60">Stock: {product.stock}</p>
              </div>
              <p className="text-sm text-black/70">{product.description}</p>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={Math.max(product.stock, 1)}
                  value={qtyByProduct[product.id] ?? 1}
                  onChange={(event) =>
                    setQtyByProduct((prev) => ({
                      ...prev,
                      [product.id]: Math.max(1, Number(event.target.value) || 1),
                    }))
                  }
                  className="w-20 border border-black/20 px-3 py-2 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleOrder(product)}
                  className="border border-black px-5 py-2 text-xs uppercase tracking-[0.18em] transition hover:bg-black hover:text-white"
                >
                  Commander
                </button>
              </div>
              <p className="text-sm tracking-wide">{formatPrice(product.price_eur)}</p>
            </div>
          ))}
        </div>
        {orderMessage ? <p className="mt-5 text-sm text-black/75">{orderMessage}</p> : null}
      </section>

      <section id="collection" className="border-t border-black/15 px-6 py-20 md:px-12 lg:px-20">
        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Collection</h2>
        <p className="mt-3 max-w-2xl text-black/70">Editions iconiques LUX-<span className="text-[#cba64b]">R</span>-PHONE en finition rare.</p>

        <div className="mt-12 border-t border-black/15">
          <div className="grid gap-4 border-b border-black/15 py-8 md:grid-cols-[1.2fr_2fr_auto] md:items-center md:gap-8">
            <span className="text-lg font-medium">LXR Gold Heritage</span>
            <span className="text-sm text-black/70">Cadre gold brosse, dos ceramique blanche, numerotation limitee.</span>
            <span className="text-sm tracking-wide">Edition Limitee</span>
          </div>
          <div className="grid gap-4 border-b border-black/15 py-8 md:grid-cols-[1.2fr_2fr_auto] md:items-center md:gap-8">
            <span className="text-lg font-medium">LXR Obsidian Noir</span>
            <span className="text-sm text-black/70">Finition noire profonde, verre anti-trace, style minimal ultra luxe.</span>
            <span className="text-sm tracking-wide">Serie Prestige</span>
          </div>
        </div>
      </section>

      {isAdmin && bossOpen ? (
        <section id="boss" className="border-t border-black/20 px-6 py-20 md:px-12 lg:px-20">
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">BOSS - Administration</h2>
          <p className="mt-3 max-w-3xl text-black/70">
            Ajoute des produits, gere le stock, confirme/refuse les commandes, traite les plaintes et surveille les activites.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={runDbDiagnostics}
              className="border border-black px-5 py-2 text-xs uppercase tracking-[0.16em] transition hover:bg-black hover:text-white"
            >
              Tester la base
            </button>
            <button
              type="button"
              onClick={runCrudTests}
              className="border border-black px-5 py-2 text-xs uppercase tracking-[0.16em] transition hover:bg-black hover:text-white"
            >
              Tester CRUD complet
            </button>
            {diagLoading ? <p className="text-sm text-black/70">Tests en cours...</p> : null}
            {crudLoading ? <p className="text-sm text-black/70">CRUD en cours...</p> : null}
          </div>

          {dbDiagnostics.length > 0 ? (
            <div className="mt-4 border-y border-black/15 py-4">
              {dbDiagnostics.map((item) => (
                <p key={item.label} className={`py-1 text-sm ${item.ok ? "text-black/80" : "text-red-700"}`}>
                  {item.ok ? "OK" : "ERR"} - {item.label}: {item.detail}
                </p>
              ))}
            </div>
          ) : null}

          {crudTests.length > 0 ? (
            <div className="mt-4 border-y border-black/15 py-4">
              {crudTests.map((item) => (
                <p key={item.label} className={`py-1 text-sm ${item.ok ? "text-black/80" : "text-red-700"}`}>
                  {item.ok ? "OK" : "ERR"} - {item.label}: {item.detail}
                </p>
              ))}
            </div>
          ) : null}

          <form onSubmit={handleAddProduct} className="mt-10 grid gap-4 border-y border-black/15 py-8 md:grid-cols-4">
            <input
              type="text"
              required
              value={newProduct.name}
              onChange={(event) => setNewProduct((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Nom produit"
              className="border border-black/20 px-4 py-3 text-sm outline-none"
            />
            <input
              type="text"
              required
              value={newProduct.description}
              onChange={(event) => setNewProduct((prev) => ({ ...prev, description: event.target.value }))}
              placeholder="Description"
              className="border border-black/20 px-4 py-3 text-sm outline-none"
            />
            <input
              type="number"
              required
              value={newProduct.price}
              onChange={(event) => setNewProduct((prev) => ({ ...prev, price: event.target.value }))}
              placeholder="Prix EUR"
              className="border border-black/20 px-4 py-3 text-sm outline-none"
            />
            <div className="flex gap-3">
              <input
                type="number"
                required
                value={newProduct.stock}
                onChange={(event) => setNewProduct((prev) => ({ ...prev, stock: event.target.value }))}
                placeholder="Stock"
                className="w-full border border-black/20 px-4 py-3 text-sm outline-none"
              />
              <button
                type="submit"
                className="border border-black px-5 py-3 text-xs uppercase tracking-[0.16em] transition hover:bg-black hover:text-white"
              >
                Ajouter
              </button>
            </div>
          </form>

          <div className="mt-10 border-t border-black/15">
            <h3 className="py-6 text-sm font-medium uppercase tracking-[0.2em] text-black/65">Gestion Stock</h3>
            {products.map((product) => (
              <div key={`stock-${product.id}`} className="grid gap-4 border-b border-black/15 py-5 md:grid-cols-[1.2fr_auto_auto] md:items-center">
                <p>{product.name}</p>
                <input
                  type="number"
                  value={stockByProduct[product.id] ?? product.stock}
                  onChange={(event) =>
                    setStockByProduct((prev) => ({
                      ...prev,
                      [product.id]: event.target.value,
                    }))
                  }
                  className="w-28 border border-black/20 px-3 py-2 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleStockUpdate(product.id)}
                  className="border border-black px-4 py-2 text-xs uppercase tracking-[0.16em] transition hover:bg-black hover:text-white"
                >
                  MAJ
                </button>
              </div>
            ))}
          </div>

          <div className="mt-12 border-t border-black/15">
            <h3 className="py-6 text-sm font-medium uppercase tracking-[0.2em] text-black/65">Commandes Clients</h3>
            {adminOrders.map((order) => (
              <div key={order.id} className="grid gap-4 border-b border-black/15 py-5 md:grid-cols-[1fr_1fr_1fr_auto] md:items-center">
                <p className="text-sm">#{order.id} - {order.customer_email}</p>
                <p className="text-sm">{order.product_name} x{order.quantity}</p>
                <p className="text-sm">{formatPrice(order.total_price_eur)} - {order.status}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleOrderStatus(order.id, "confirmed")}
                    className="border border-black px-3 py-2 text-[11px] uppercase tracking-[0.14em] transition hover:bg-black hover:text-white"
                  >
                    Confirmer
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOrderStatus(order.id, "rejected")}
                    className="border border-black px-3 py-2 text-[11px] uppercase tracking-[0.14em] transition hover:bg-black hover:text-white"
                  >
                    Refuser
                  </button>
                </div>
              </div>
            ))}
            {adminOrders.length === 0 ? <p className="py-5 text-sm text-black/65">Aucune commande.</p> : null}
          </div>

          <div className="mt-12 border-t border-black/15">
            <h3 className="py-6 text-sm font-medium uppercase tracking-[0.2em] text-black/65">Plaintes Clients</h3>
            {adminComplaints.map((complaint) => (
              <div key={complaint.id} className="grid gap-4 border-b border-black/15 py-5 md:grid-cols-[1fr_2fr_auto] md:items-center">
                <p className="text-sm">{complaint.customer_email}</p>
                <p className="text-sm">
                  {complaint.subject}: {complaint.message}
                </p>
                <div className="flex items-center gap-3">
                  <span className="text-xs uppercase tracking-[0.12em]">{complaint.status}</span>
                  {complaint.status === "open" ? (
                    <button
                      type="button"
                      onClick={() => handleComplaintStatus(complaint.id, "resolved")}
                      className="border border-black px-3 py-2 text-[11px] uppercase tracking-[0.14em] transition hover:bg-black hover:text-white"
                    >
                      Resoudre
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
            {adminComplaints.length === 0 ? <p className="py-5 text-sm text-black/65">Aucune plainte.</p> : null}
          </div>

          <div className="mt-12 border-t border-black/15">
            <h3 className="py-6 text-sm font-medium uppercase tracking-[0.2em] text-black/65">Journal Activites</h3>
            {adminActivities.map((activity) => (
              <div key={activity.id} className="grid gap-3 border-b border-black/15 py-4 md:grid-cols-[1fr_auto_auto] md:items-center">
                <p className="text-sm">{activity.actor_email} - {activity.action}</p>
                <p className="text-xs text-black/70">{activity.details}</p>
                <p className="text-xs text-black/60">{new Date(activity.created_at).toLocaleString("fr-FR")}</p>
              </div>
            ))}
            {adminActivities.length === 0 ? <p className="py-5 text-sm text-black/65">Aucune activite.</p> : null}
          </div>

          {adminLoading ? <p className="mt-6 text-sm text-black/60">Chargement panel BOSS...</p> : null}
          {adminMessage ? <p className="mt-3 text-sm text-black/70">{adminMessage}</p> : null}
        </section>
      ) : null}

      <section id="contact" className="border-t border-black bg-black px-6 py-20 text-white md:px-12 lg:px-20">
        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Contact</h2>
        <p className="mt-4 max-w-2xl text-white/75">
          Ecris-nous pour un conseil achat ou pour signaler un probleme client.
        </p>

        <div className="mt-10 grid gap-10 lg:grid-cols-2">
          <form onSubmit={handleContactSubmit} className="grid gap-4">
            <label className="text-xs uppercase tracking-[0.2em] text-white/70">Nom Complet</label>
            <input
              type="text"
              required
              value={contactForm.fullName}
              onChange={(event) => setContactForm((prev) => ({ ...prev, fullName: event.target.value }))}
              className="w-full border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#cba64b]"
              placeholder="Ex: Karim Luxe"
            />

            <label className="text-xs uppercase tracking-[0.2em] text-white/70">Email</label>
            <input
              type="email"
              required
              value={contactForm.email}
              onChange={(event) => setContactForm((prev) => ({ ...prev, email: event.target.value }))}
              className="w-full border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#cba64b]"
              placeholder="Ex: client@email.com"
            />

            <label className="text-xs uppercase tracking-[0.2em] text-white/70">Message</label>
            <textarea
              required
              rows={5}
              value={contactForm.message}
              onChange={(event) => setContactForm((prev) => ({ ...prev, message: event.target.value }))}
              className="w-full resize-none border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#cba64b]"
              placeholder="Dis-nous ton besoin."
            />

            <div className="mt-2 flex items-center gap-4">
              <button
                type="submit"
                disabled={contactState === "sending"}
                className="border border-white px-7 py-3 text-sm tracking-wide text-white transition hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-60"
              >
                {contactState === "sending" ? "ENVOI..." : "ENVOYER"}
              </button>
              <a href="mailto:contact@lux-r-phone.com" className="text-sm text-white/75 underline-offset-4 hover:underline">
                contact@lux-r-phone.com
              </a>
            </div>
            {contactMessage ? <p className="text-sm text-white/80">{contactMessage}</p> : null}
          </form>

          <form onSubmit={handleComplaintSubmit} className="grid gap-4">
            <p className="text-xs uppercase tracking-[0.2em] text-white/70">Plainte Client</p>
            <input
              type="text"
              required
              value={complaintForm.subject}
              onChange={(event) => setComplaintForm((prev) => ({ ...prev, subject: event.target.value }))}
              className="w-full border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#cba64b]"
              placeholder="Sujet"
            />
            <textarea
              required
              rows={7}
              value={complaintForm.message}
              onChange={(event) => setComplaintForm((prev) => ({ ...prev, message: event.target.value }))}
              className="w-full resize-none border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#cba64b]"
              placeholder="Decris le probleme rencontre."
            />
            <button
              type="submit"
              className="w-fit border border-white px-7 py-3 text-sm tracking-wide text-white transition hover:bg-white hover:text-black"
            >
              Envoyer Plainte
            </button>
            {complaintMessage ? <p className="text-sm text-white/80">{complaintMessage}</p> : null}
          </form>
        </div>

        {!isSupabaseReady ? (
          <p className="mt-6 text-xs uppercase tracking-[0.12em] text-[#cba64b]">
            {supabaseConfigMessage || "Base non configuree"} Ajoute les variables dans .env.local
          </p>
        ) : null}
      </section>

      {showAuthPanel ? (
        <section className="fixed inset-0 z-40 bg-black/65 px-6 py-10">
          <div className="mx-auto max-w-xl border border-white/20 bg-black px-6 py-8 text-white md:px-8">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold tracking-tight">{authMode === "login" ? "Login" : "Creer un compte"}</h2>
              <button
                type="button"
                onClick={() => setShowAuthPanel(false)}
                className="border border-white/30 px-3 py-1 text-xs uppercase tracking-[0.16em]"
              >
                Fermer
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-6 grid gap-4">
              {authMode === "register" ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={authForm.lastName}
                      onChange={(event) => setAuthForm((prev) => ({ ...prev, lastName: event.target.value }))}
                      placeholder="Nom"
                      className="w-full border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={authForm.firstName}
                      onChange={(event) => setAuthForm((prev) => ({ ...prev, firstName: event.target.value }))}
                      placeholder="Prenom"
                      className="w-full border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none"
                    />
                  </div>
                  <select
                    required
                    value={authForm.wilaya}
                    onChange={(event) => setAuthForm((prev) => ({ ...prev, wilaya: event.target.value }))}
                    className="w-full border border-white/35 bg-black px-4 py-3 text-sm text-white outline-none"
                  >
                    <option value="">Choisir une wilaya d'Algerie</option>
                    {algeriaWilayas.map((wilaya) => (
                      <option key={wilaya} value={wilaya}>
                        {wilaya}
                      </option>
                    ))}
                  </select>
                </>
              ) : null}

              <input
                type="tel"
                required
                value={authForm.phone}
                onChange={(event) => setAuthForm((prev) => ({ ...prev, phone: event.target.value }))}
                placeholder="Numero de telephone"
                className="w-full border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none"
              />
              <input
                type="password"
                required
                value={authForm.password}
                onChange={(event) => setAuthForm((prev) => ({ ...prev, password: event.target.value }))}
                placeholder="Mot de passe"
                className="w-full border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none"
              />
              {authMode === "register" ? (
                <input
                  type="password"
                  required
                  value={authForm.confirmPassword}
                  onChange={(event) => setAuthForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
                  placeholder="Confirmer mot de passe"
                  className="w-full border border-white/35 bg-transparent px-4 py-3 text-sm text-white outline-none"
                />
              ) : null}

              <button
                type="submit"
                disabled={authLoading}
                className="w-fit border border-white px-6 py-2 text-sm uppercase tracking-[0.16em] transition hover:bg-white hover:text-black disabled:opacity-60"
              >
                {authLoading ? "Chargement..." : authMode === "login" ? "Se connecter" : "Creer compte"}
              </button>
            </form>

            <button
              type="button"
              onClick={() => setAuthMode((prev) => (prev === "login" ? "register" : "login"))}
              className="mt-5 text-xs uppercase tracking-[0.16em] text-white/70 underline-offset-4 hover:underline"
            >
              {authMode === "login" ? "Nouveau ici ? Creer un compte" : "Deja un compte ? Login"}
            </button>
            {authMessage ? <p className="mt-4 text-sm text-white/80">{authMessage}</p> : null}
          </div>
        </section>
      ) : null}
    </main>
  );
}
