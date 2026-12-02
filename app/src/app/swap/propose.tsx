import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { useToast } from "@/components/Toast";
import { Button, Card, EmptyState, ErrorState, Header, ListingImage, RowSkeleton, Screen, SectionTitle } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { inr } from "@/lib/format";

export default function ProposeSwap() {
  const { requested } = useLocalSearchParams<{ requested: string }>();
  const requestedId = Number(requested);
  const toast = useToast();
  const qc = useQueryClient();
  const [offeredId, setOfferedId] = useState<number | null>(null);

  const target = useQuery({ queryKey: ["listing", requestedId], queryFn: () => api.listing(requestedId) });
  const mine = useQuery({ queryKey: ["my-listings"], queryFn: api.myListings });
  const active = (mine.data ?? []).filter((l) => l.status === "active");
  const quote = useQuery({
    queryKey: ["swap-quote", offeredId, requestedId], enabled: offeredId !== null,
    queryFn: () => api.swapQuote(offeredId!, requestedId),
  });

  const propose = useMutation({
    mutationFn: () => api.proposeSwap(offeredId!, requestedId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["swaps"] }); toast.show("Swap proposed! 🔄", "success"); router.dismissAll?.(); router.replace("/swaps"); },
    onError: (e) => toast.show(errorMessage(e), "error"),
  });

  const t = target.data;
  const topup = quote.data?.cash_topup ?? 0;

  return (
    <Screen scroll={false} edges={["top", "bottom"]}>
      <Header title="Propose a swap" subtitle="We price both items so it's fair" onBack />
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 16 }}>
      {target.isLoading || mine.isLoading ? <RowSkeleton /> : target.isError ? <ErrorState message={errorMessage(target.error)} onRetry={() => target.refetch()} /> : t && (
        <>
          <SectionTitle>You want</SectionTitle>
          <Card className="flex-row items-center gap-3">
            <View style={{ width: 72 }}><ListingImage listing={t} height={72} radius={14} /></View>
            <View className="flex-1">
              <Text className="text-[16px] font-bold text-ink dark:text-white" numberOfLines={2}>{t.title}</Text>
              <Text className="text-[13px] text-ink/60 dark:text-white/60">Fair value ~{inr(t.suggested_price)}</Text>
            </View>
          </Card>

          <SectionTitle>You offer</SectionTitle>
          {active.length === 0 ? (
            <EmptyState emoji="🎁" title="You've nothing to offer yet" body="List an item first, then you can trade it."
              action={<Button title="Sell an item" icon="add" onPress={() => router.replace("/sell")} />} />
          ) : (
            <View className="gap-2">
              {active.map((l) => {
                const on = offeredId === l.id;
                return (
                  <Pressable key={l.id} onPress={() => setOfferedId(l.id)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                    <Card className={`flex-row items-center gap-3 ${on ? "border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-900/30" : ""}`}>
                      <View style={{ width: 56 }}><ListingImage listing={l} height={56} radius={12} /></View>
                      <View className="flex-1">
                        <Text className="text-[15px] font-bold text-ink dark:text-white" numberOfLines={1}>{l.title}</Text>
                        <Text className="text-[13px] text-ink/60 dark:text-white/60">Fair value ~{inr(l.suggested_price)}</Text>
                      </View>
                      <View className={`h-6 w-6 items-center justify-center rounded-full border-2 ${on ? "border-brand-500 bg-brand-500" : "border-brand-200 dark:border-night-line"}`}>
                        {on && <Text className="text-[12px] font-bold text-white">✓</Text>}
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          )}

        </>
      )}
      </ScrollView>

      {/* Pinned to the bottom so the result of picking an item is always visible */}
      {active.length > 0 && t && (
        <View className="-mx-4 border-t border-ink/10 bg-cream px-4 pb-2 pt-3 dark:border-white/10 dark:bg-night">
          {offeredId === null ? (
            <Text className="mb-2 text-center text-[13px] text-ink/60 dark:text-white/60">Pick one of your items above to see the fair swap</Text>
          ) : quote.isLoading ? (
            <View className="mb-2 flex-row items-center justify-center gap-2">
              <ActivityIndicator color="#22a355" /><Text className="text-[13px] text-ink/60 dark:text-white/60">Working out a fair swap…</Text>
            </View>
          ) : quote.isError ? (
            <Text onPress={() => quote.refetch()} className="mb-2 text-center text-[13px] font-semibold text-red-600">{errorMessage(quote.error)} · Tap to retry</Text>
          ) : quote.data ? (
            <View className="mb-2 rounded-2xl bg-brand-50 p-3 dark:bg-brand-900/30">
              <Text className="text-[11px] font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">Fair swap</Text>
              <Text className="text-[18px] font-extrabold text-ink dark:text-white">
                {topup === 0 ? "Even swap, no cash needed" : topup > 0 ? `Swap + you add ${inr(topup)}` : `Swap + they add ${inr(-topup)}`}
              </Text>
              <Text className="text-[12px] text-ink/70 dark:text-white/70" numberOfLines={2}>{quote.data.summary}</Text>
            </View>
          ) : null}
          <Button title={offeredId === null ? "Select an item to offer" : "Send swap offer"} icon="swap-horizontal"
            onPress={() => propose.mutate()} loading={propose.isPending} disabled={offeredId === null || !quote.data} />
        </View>
      )}
    </Screen>
  );
}
