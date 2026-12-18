"use client";

import { FingerprintIcon, MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Json, TwoFactorChallenge } from "@dafne/contracts";
import { Alert, AlertDescription, AlertTitle } from "@dafne/frontend-ui/components/alert";
import { Button } from "@dafne/frontend-ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@dafne/frontend-ui/components/card";
import { Checkbox } from "@dafne/frontend-ui/components/checkbox";
import { Field, FieldLabel } from "@dafne/frontend-ui/components/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@dafne/frontend-ui/components/input-otp";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { Tabs, TabsList, TabsTrigger } from "@dafne/frontend-ui/components/tabs";
import {
  authClient,
  getTwoFactorChallenge,
  useAuthErrorMessage,
  verifyTwoFactorPasskey,
} from "@dafne/frontend-auth/client";
import type { AuthError } from "@dafne/frontend-auth";
import { useReturnTo } from "@/lib/return-to";

/** The second step of the sign-in, after the password. */
export const TWO_FACTOR_PATH = "/two-factor";

const CODE_LENGTH = 6;

type Challenge = Json<TwoFactorChallenge>;
type ChannelId = Challenge["channels"][number]["id"];

/** Errors after which the pending sign-in is gone: the password again. */
const SIGN_IN_AGAIN = new Set(["INVALID_TWO_FACTOR_COOKIE", "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE"]);

/**
 * The second factor: the channels the account may use (passkey first),
 * an emailed code or a passkey, and "trust this device" when the admins
 * allow it. Without a pending sign-in (expired), back to sign-in.
 */
export function TwoFactorForm() {
  const t = useTranslations("auth.twoFactor");
  const router = useRouter();
  const authErrorMessage = useAuthErrorMessage();
  const { withReturnTo, continueToApp } = useReturnTo();
  const signInPath = withReturnTo("/sign-in");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [channel, setChannel] = useState<ChannelId | null>(null);
  const [error, setError] = useState<AuthError | null>(null);
  const [trustDevice, setTrustDevice] = useState(false);
  const [navigating, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void getTwoFactorChallenge().then(({ data, error }) => {
      if (cancelled) {
        return;
      }
      if (error) {
        router.replace(signInPath);
        return;
      }
      setChallenge(data);
      setChannel(data.channels[0]?.id ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [router, signInPath]);

  /** Signed in: back to the app that asked, with the new session cookie. */
  const done = () =>
    startTransition(() => {
      continueToApp();
    });

  /** Shows the error; sends the user back to sign in when the sign-in is gone. */
  const fail = (failure: AuthError) => {
    setError(failure);
    if (failure.code && SIGN_IN_AGAIN.has(failure.code)) {
      setChallenge((current) => (current ? { ...current, channels: [] } : current));
    }
  };

  if (!challenge || !channel) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{t("title")}</CardTitle>
          <CardDescription>{t("loading")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  const signInGone = challenge.channels.length === 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>{authErrorMessage(error)}</AlertDescription>
          </Alert>
        )}
        {!signInGone && challenge.channels.length > 1 && (
          <Tabs
            value={channel}
            onValueChange={(value) => {
              setChannel(value as ChannelId);
              setError(null);
            }}
          >
            <TabsList className="w-full">
              {challenge.channels.map(({ id }) => (
                <TabsTrigger key={id} value={id}>
                  {id === "email" ? <MailIcon /> : <FingerprintIcon />}
                  {t(`${id}.tab`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
        {!signInGone && channel === "email" && (
          <EmailCode
            challenge={challenge}
            trustDevice={trustDevice}
            pending={navigating}
            onDone={done}
            onError={fail}
            onClearError={() => setError(null)}
          />
        )}
        {!signInGone && channel === "passkey" && (
          <Button
            className="w-full"
            disabled={navigating}
            onClick={async () => {
              setError(null);
              const { error } = await verifyTwoFactorPasskey({ trustDevice });
              if (error) {
                fail(error);
                return;
              }
              done();
            }}
          >
            {navigating ? <Spinner data-icon="inline-start" /> : <FingerprintIcon />}
            {t("passkey.submit")}
          </Button>
        )}
        {!signInGone && channel === "passkey" && (
          <p className="text-muted-foreground text-sm">{t("passkey.description")}</p>
        )}
        {!signInGone && challenge.trustDeviceAllowed && (
          <Field orientation="horizontal">
            <Checkbox
              id="trust-device"
              checked={trustDevice}
              onCheckedChange={(checked) => setTrustDevice(checked === true)}
            />
            <FieldLabel htmlFor="trust-device" className="font-normal">
              {t("trustDevice")}
            </FieldLabel>
          </Field>
        )}
      </CardContent>
      <CardFooter className="justify-center">
        <Link href={signInPath} className="text-muted-foreground text-sm underline underline-offset-4">
          {t("backToSignIn")}
        </Link>
      </CardFooter>
    </Card>
  );
}

/** Sends the code once on mount, then takes it; it can send a new one. */
function EmailCode({
  challenge,
  trustDevice,
  pending,
  onDone,
  onError,
  onClearError,
}: {
  challenge: Challenge;
  trustDevice: boolean;
  pending: boolean;
  onDone: () => void;
  onError: (error: AuthError) => void;
  onClearError: () => void;
}) {
  const t = useTranslations("auth.twoFactor.email");
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const sentOnce = useRef(false);
  const destination = challenge.channels.find((c) => c.id === "email");

  const send = async () => {
    setSending(true);
    const { error } = await authClient.twoFactor.sendOtp({});
    setSending(false);
    if (error) {
      onError(error);
      return false;
    }
    return true;
  };

  useEffect(() => {
    // Once per visit (React runs effects twice in development).
    if (sentOnce.current) {
      return;
    }
    sentOnce.current = true;
    void send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verify = async (value: string) => {
    onClearError();
    setVerifying(true);
    const { error } = await authClient.twoFactor.verifyOtp({ code: value, trustDevice });
    setVerifying(false);
    if (error) {
      setCode("");
      onError(error);
      return;
    }
    onDone();
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === CODE_LENGTH) {
          void verify(code);
        }
      }}
    >
      <p className="text-muted-foreground text-sm">
        {t.rich("sentTo", {
          email: () => (
            <span className="font-medium text-foreground">
              {destination && "destination" in destination ? destination.destination : ""}
            </span>
          ),
        })}{" "}
        {t("validFor", { minutes: challenge.codeTtlMinutes })}
      </p>
      <Field>
        <FieldLabel htmlFor="two-factor-code">{t("code")}</FieldLabel>
        <InputOTP
          id="two-factor-code"
          maxLength={CODE_LENGTH}
          inputMode="numeric"
          pattern="^[0-9]*$"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={setCode}
          onComplete={(value: string) => void verify(value)}
          disabled={verifying || pending}
        >
          <InputOTPGroup>
            {Array.from({ length: CODE_LENGTH }, (_, index) => (
              <InputOTPSlot key={index} index={index} />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </Field>
      <Button type="submit" className="w-full" disabled={code.length !== CODE_LENGTH || verifying || pending}>
        {(verifying || pending) && <Spinner data-icon="inline-start" />}
        {t("submit")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={sending}
        onClick={async () => {
          onClearError();
          setResent(await send());
        }}
      >
        {sending ? t("sending") : t("resend")}
      </Button>
      {resent && <p className="text-muted-foreground text-center text-sm">{t("resent")}</p>}
    </form>
  );
}
