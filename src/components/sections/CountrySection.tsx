"use client";

import React, { useState } from "react";
import Image from "next/image";
import { User, Country, GuildMember } from "@/types";
import { Flag } from "@/components/ui/Flag";
import { Chip } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { SnowCap } from "@/components/decorations/SnowCap";
import { GuildChatModal } from "@/components/interactions/GuildChatModal";

interface CountrySectionProps {
  user: User;
  countries: Country[];
  guildMembers: GuildMember[];
  onAskJoin: (country: Country) => void;
}

const MEDALS = ["rank_gold_1", "rank_silver_2", "rank_bronze_3"];

export function CountrySection({
  user,
  countries,
  guildMembers,
  onAskJoin,
}: CountrySectionProps) {
  const [activeTab, setActiveTab] = useState<"top" | "mine">("top");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCountryCode, setSelectedCountryCode] = useState<string | null>(null);
  const [foreignMembers, setForeignMembers] = useState<Record<string, GuildMember[]>>({});
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const myCountry = user.country;
  const targetCode = selectedCountryCode || myCountry?.code || "in";
  const displayedCountry = countries.find((c) => c.code === targetCode) || myCountry || countries[0];
  const isViewingMyCountry = Boolean(myCountry && myCountry.code === displayedCountry?.code);
  const myGuildMember = isViewingMyCountry ? guildMembers.find((m) => m.is_me) : undefined;

  // Fetch foreign country members dynamically when inspecting another country
  React.useEffect(() => {
    if (!isViewingMyCountry && displayedCountry?.code) {
      const code = displayedCountry.code;
      if (foreignMembers[code] !== undefined) return;

      setLoadingCode(code);
      let storedSession: string | null = null;
      try {
        storedSession = localStorage.getItem("cw_session");
      } catch { }
      const tg = typeof window !== "undefined" ? (window as any).Telegram?.WebApp : null;
      const initDataString = tg?.initData || "";

      fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "get_country_members",
          sessionToken: storedSession || undefined,
          initData: initDataString || undefined,
          telegramId: user.telegram_id,
          data: { countryCode: code },
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.ok && Array.isArray(data.members)) {
            setForeignMembers((prev) => ({ ...prev, [code]: data.members }));
          } else {
            setForeignMembers((prev) => ({ ...prev, [code]: [] }));
          }
        })
        .catch(() => {
          setForeignMembers((prev) => ({ ...prev, [code]: [] }));
        })
        .finally(() => {
          setLoadingCode(null);
        });
    }
  }, [isViewingMyCountry, displayedCountry?.code, foreignMembers, user.telegram_id]);

  const displayMembers: GuildMember[] = isViewingMyCountry
    ? guildMembers
    : (foreignMembers[displayedCountry?.code || ""] || []);
  const isCurrentlyLoading = !isViewingMyCountry && loadingCode === displayedCountry?.code;

  const isSearching = searchQuery.trim().length > 0;

  let filteredCountries: Country[] = [];
  if (isSearching) {
    const q = searchQuery.trim().toLowerCase();
    // 1. Prioritize countries that start with search query (or exact 2-letter country code match)
    const startsWithMatches = countries.filter(
      (c) => c.name.toLowerCase().startsWith(q) || c.code.toLowerCase() === q
    );
    // 2. Secondary matches: countries that contain the search query elsewhere
    const containsMatches = countries.filter(
      (c) =>
        !c.name.toLowerCase().startsWith(q) &&
        c.code.toLowerCase() !== q &&
        c.name.toLowerCase().includes(q)
    );
    filteredCountries = [...startsWithMatches, ...containsMatches];
  } else {
    // When not searching: show all countries that have members, ranked by points & members
    const activeWithMembers = countries.filter((c) => c.members > 0);
    filteredCountries = activeWithMembers.length > 0 ? activeWithMembers : countries.slice(0, 10);
  }

  return (
    <div className="px-4 py-1 pb-6">
      {/* 1. Hero */}
      <div className="text-center relative pt-1 animate-fadeUp">
        <h2 className="text-[24px] font-extrabold mt-1 tracking-[-0.4px] text-[var(--text)] flex items-center justify-center gap-2">
          {myCountry ? (
            <>
              <Flag code={myCountry.code} className="w-[26px] h-[26px] align-middle" />
              <span>YOUR <span className="text-[var(--g)]">GUILD</span></span>
            </>
          ) : (
            <>JOIN YOUR <span className="text-[var(--g)]">COUNTRY</span></>
          )}
        </h2>
        <Image
          src="/assets/country_flags.webp"
          alt="Flags Strip"
          width={240}
          height={60}
          className="w-[220px] max-w-[240px] mx-auto mt-3 opacity-95 object-contain"
        />
      </div>

      {/* 2. Search Bar (Top Tab Only) */}
      {activeTab === "top" && (
        <div className="flex items-center gap-2.5 mt-4 px-3.5 h-[46px] bg-[var(--card2)] border border-[var(--line)] rounded-[14px]">
          <svg className="w-[18px] h-[18px] stroke-[var(--muted)] fill-none stroke-[2.2] flex-shrink-0" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your country..."
            className="flex-1 bg-transparent border-none outline-none text-[var(--text)] text-[14px] font-semibold min-w-0 placeholder:text-[var(--muted2)]"
          />
        </div>
      )}

      {/* 3. Sub Tabs */}
      <div className="grid grid-cols-2 gap-2 mt-3 p-1.5 bg-[var(--card2)] border border-[var(--line2)] rounded-[15px]">
        <button
          onClick={() => {
            setActiveTab("top");
          }}
          className={`py-[11px] rounded-[11px] text-[13.5px] font-extrabold transition-all ${
            activeTab === "top"
              ? "bg-[var(--g)] text-[var(--gtxt)] shadow-[0_4px_14px_rgba(25,230,140,0.3)]"
              : "text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          Top Countries
        </button>
        <button
          onClick={() => {
            setSelectedCountryCode(myCountry?.code || "in");
            setActiveTab("mine");
          }}
          className={`py-[11px] rounded-[11px] text-[13.5px] font-extrabold transition-all ${
            activeTab === "mine"
              ? "bg-[var(--g)] text-[var(--gtxt)] shadow-[0_4px_14px_rgba(25,230,140,0.3)]"
              : "text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          {myCountry ? "My Country" : "Country Details"}
        </button>
      </div>

      {/* 4. Tab Content */}
      <div className="mt-3.5">
        {activeTab === "top" ? (
          <div>
            {/* Pinned My Country Card if user is outside the Top 10 */}
            {!isSearching && myCountry && !filteredCountries.some((c) => c.code === myCountry.code) && (
              <div
                onClick={() => {
                  setSelectedCountryCode(myCountry.code);
                  setActiveTab("mine");
                }}
                className="flex items-center gap-2.5 p-[10px_12px] mb-3 rounded-[15px] bg-gradient-to-r from-[#173826] to-[#0D2418] border border-[var(--g)] cursor-pointer shadow-[0_0_18px_rgba(25,230,140,0.18)]"
              >
                <div className="w-8 text-center flex-shrink-0 font-extrabold text-[var(--g)] text-[14px]">
                  #{myCountry.rank}
                </div>
                <Flag code={myCountry.code} className="w-[38px] h-[38px]" />
                <div className="flex-1 min-w-0">
                  <div className="text-[14.5px] font-extrabold text-white flex items-center gap-1.5 truncate">
                    <span>{myCountry.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--g)]/20 text-[var(--g)] font-bold">YOUR GUILD</span>
                  </div>
                  <div className="text-[11.5px] text-[#A6C5B3] font-semibold mt-0.5">
                    {myCountry.members.toLocaleString()} Members • {myCountry.points.toLocaleString()} pts
                  </div>
                </div>
                <Chip variant="ok">Joined</Chip>
              </div>
            )}

            {filteredCountries.length ? (
              filteredCountries.map((c) => {
                const isMine = myCountry?.code === c.code;
                const isTop3 = c.rank > 0 && c.rank <= 3 && c.points > 0;
                const medalName = isTop3 ? MEDALS[c.rank - 1] : null;

                return (
                  <div
                    key={c.code}
                    onClick={() => {
                      setSelectedCountryCode(c.code);
                      setActiveTab("mine");
                    }}
                    className={`flex items-center gap-2.5 p-[10px_12px] mb-2 rounded-[15px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[var(--line2)] cursor-pointer hover:border-[var(--g)] active:scale-[0.99] transition-all ${
                      isMine ? "border-[var(--g)] shadow-[0_0_18px_rgba(25,230,140,0.15)]" : ""
                    }`}
                  >
                    <div className="w-8 text-center flex-shrink-0 font-extrabold text-[var(--muted)] text-[14px] flex items-center justify-center">
                      {medalName ? (
                        <Image
                          src={`/assets/${medalName}.webp`}
                          alt={`Rank ${c.rank}`}
                          width={32}
                          height={32}
                          className="w-8 h-8 object-contain"
                        />
                      ) : c.rank > 0 ? (
                        <span className="text-[var(--text)] font-extrabold">#{c.rank}</span>
                      ) : (
                        <span className="text-[var(--muted2)] font-bold text-[16px]">-</span>
                      )}
                    </div>

                    <Flag code={c.code} className="w-[38px] h-[38px]" />

                    <div className="flex-1 min-w-0">
                      <div className="text-[14.5px] font-extrabold text-[var(--text)] truncate">{c.name}</div>
                      <div className="text-[11.5px] text-[var(--muted)] font-semibold mt-0.5">
                        {c.members.toLocaleString()} Members • {c.points.toLocaleString()} pts
                      </div>
                    </div>

                    <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                      {isMine ? (
                        <Chip variant="ok">Joined</Chip>
                      ) : !myCountry ? (
                        <Button variant="sm" onClick={() => onAskJoin(c)}>
                          Join
                        </Button>
                      ) : (
                        <span
                          onClick={() => {
                            setSelectedCountryCode(c.code);
                            setActiveTab("mine");
                          }}
                          className="text-[12px] font-bold text-[var(--muted)] hover:text-[var(--text)] cursor-pointer px-1.5 py-1"
                        >
                          View ›
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8 text-[var(--muted)] text-[13px] font-semibold">
                <b>No country found</b>
                <div>Try a different name or code.</div>
              </div>
            )}
          </div>
        ) : (
          /* Country Details / My Country View */
          <div>
            {displayedCountry ? (
              <div>
                {/* Guild Header Card */}
                <div className="card-base p-[18px] text-center mt-1.5 relative overflow-hidden">
                  <SnowCap variant="compact" />
                  <div className="w-16 h-16 mx-auto mb-2.5 relative z-10">
                    <Flag code={displayedCountry.code} big className="w-full h-full" />
                  </div>
                  <h3 className="text-[22px] font-extrabold text-[var(--text)]">{displayedCountry.name}</h3>
                  <div className="inline-flex items-center gap-1.5 mt-1.5 text-[13px] font-extrabold text-[var(--gold)]">
                    <Image
                      src="/assets/country_crown.webp"
                      alt="Crown"
                      width={22}
                      height={22}
                      className="w-[22px] h-[22px] object-contain"
                    />
                    Country Rank #{displayedCountry.rank}
                  </div>

                  {/* 4 Stats Grid */}
                  <div className="grid grid-cols-4 gap-1.5 mt-4">
                    <div className="bg-[var(--card3)] border border-[var(--line2)] rounded-[12px] p-2.5 text-center">
                      <b className="block text-[15px] font-extrabold text-[var(--text)]">
                        {displayedCountry.members.toLocaleString()}
                      </b>
                      <span className="text-[10px] text-[var(--muted)] font-bold">Members</span>
                    </div>
                    <div className="bg-[var(--card3)] border border-[var(--line2)] rounded-[12px] p-2.5 text-center">
                      <b className="block text-[15px] font-extrabold text-[var(--text)]">
                        {displayedCountry.points.toLocaleString()}
                      </b>
                      <span className="text-[10px] text-[var(--muted)] font-bold">Guild Pts</span>
                    </div>
                    <div className="bg-[var(--card3)] border border-[var(--line2)] rounded-[12px] p-2.5 text-center">
                      <b className="block text-[15px] font-extrabold text-[var(--text)]">
                        {isViewingMyCountry ? (myGuildMember ? myGuildMember.points : 0).toLocaleString() : "0"}
                      </b>
                      <span className="text-[10px] text-[var(--muted)] font-bold">My Pts</span>
                    </div>
                    <div className="bg-[var(--card3)] border border-[var(--line2)] rounded-[12px] p-2.5 text-center">
                      <b className="block text-[15px] font-extrabold text-[var(--text)]">
                        {isViewingMyCountry ? (myGuildMember ? `#${myGuildMember.rank}` : "–") : "–"}
                      </b>
                      <span className="text-[10px] text-[var(--muted)] font-bold">My Rank</span>
                    </div>
                  </div>

                  {!isViewingMyCountry && (
                    <Button
                      className="mt-4 w-full"
                      onClick={() => onAskJoin(displayedCountry)}
                    >
                      {myCountry ? `Switch to ${displayedCountry.name} Guild` : `Join ${displayedCountry.name} Guild`}
                    </Button>
                  )}

                  {isViewingMyCountry && (
                    <Button
                      className="mt-4 w-full flex items-center justify-center gap-2"
                      onClick={() => setIsChatOpen(true)}
                    >
                      <span>💬</span>
                      <span>Open {displayedCountry.name} Guild Chat</span>
                    </Button>
                  )}
                </div>

                {/* Member Rankings */}
                <div className="flex items-center justify-between mt-5 mb-2.5 mx-0.5">
                  <div className="text-[17px] font-extrabold text-[var(--text)]">
                    {displayedCountry.name} Member Rankings
                  </div>
                  <div className="text-[12px] font-bold text-[var(--muted)]">
                    {isViewingMyCountry ? `${guildMembers.length} Joined` : `${displayedCountry.members} Members`}
                  </div>
                </div>

                <div className="space-y-2">
                  {/* If user is member, show user card first if not present in guildMembers */}
                  {isViewingMyCountry && !guildMembers.some((m) => m.is_me) && (
                    <div className="flex items-center gap-2.5 p-[10px_12px] rounded-[15px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[var(--g)] shadow-[0_0_14px_rgba(25,230,140,0.15)]">
                      <div className="w-8 text-center flex-shrink-0 font-extrabold text-[var(--g)] text-[14px]">
                        #1
                      </div>
                      <div className="w-[26px] h-[26px] rounded-full bg-gradient-to-br from-[var(--gd)] to-[var(--g)] text-[var(--gtxt)] flex items-center justify-center text-[12px] font-extrabold flex-shrink-0">
                        {user.first_name ? user.first_name.charAt(0).toUpperCase() : "U"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[14.5px] font-extrabold text-[var(--text)] truncate">
                          {`${user.first_name} ${user.last_name}`.trim() || user.username} (You)
                        </div>
                      </div>
                      <b className="text-[var(--g)] text-[13px] font-extrabold">
                        {(user.country?.points || 0).toLocaleString()} pts
                      </b>
                    </div>
                  )}

                  {isCurrentlyLoading ? (
                    <div className="text-center py-6 text-[var(--muted)] text-[13px] font-semibold">
                      Loading {displayedCountry.name} members...
                    </div>
                  ) : displayMembers.length > 0 ? (
                    displayMembers.map((m) => {
                      const isMe = isViewingMyCountry && (m.is_me || m.name.includes("(You)") || m.name === `${user.first_name} ${user.last_name}`.trim());
                      const isTop3 = m.rank <= 3 && m.points > 0;
                      const medalName = isTop3 ? MEDALS[m.rank - 1] : null;

                      return (
                        <div
                          key={m.name + m.rank}
                          className={`flex items-center gap-2.5 p-[10px_12px] rounded-[15px] bg-gradient-to-b from-[var(--card2)] to-[var(--card)] border border-[var(--line2)] ${
                            isMe ? "border-[var(--g)] shadow-[0_0_14px_rgba(25,230,140,0.15)]" : ""
                          }`}
                        >
                          <div className="w-8 text-center flex-shrink-0 font-extrabold text-[var(--muted)] text-[14px] flex items-center justify-center">
                            {medalName ? (
                              <Image
                                src={`/assets/${medalName}.webp`}
                                alt={`Rank ${m.rank}`}
                                width={32}
                                height={32}
                                className="w-8 h-8 object-contain"
                              />
                            ) : (
                              <span className="text-[var(--text)] font-extrabold">#{m.rank}</span>
                            )}
                          </div>

                          <div className="w-[26px] h-[26px] rounded-full bg-gradient-to-br from-[var(--gd)] to-[var(--g)] text-[var(--gtxt)] flex items-center justify-center text-[12px] font-extrabold flex-shrink-0">
                            {m.name.charAt(0).toUpperCase()}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="text-[14.5px] font-extrabold text-[var(--text)] truncate">
                              {m.name}
                              {isMe && !m.name.includes("(You)") && " (You)"}
                            </div>
                          </div>

                          <b className="text-[var(--g)] text-[13px] font-extrabold">
                            {m.points.toLocaleString()} pts
                          </b>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-6 text-[var(--muted)] text-[13px] font-semibold bg-[var(--card)] rounded-[15px] border border-[var(--line)]">
                      <b>No members in this country yet</b>
                      <div className="text-[12px] mt-1 text-[var(--muted2)]">
                        Be the first to join {displayedCountry.name} and earn guild points!
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-10 px-4 text-[var(--muted)] text-[13px] font-semibold leading-relaxed">
                <Image
                  src="/assets/country_flags.webp"
                  alt="No Country"
                  width={150}
                  height={40}
                  className="mx-auto mb-4 opacity-90 object-contain"
                />
                <b className="block text-[var(--text)] text-[16px] mb-1">Select a country to view details</b>
                Open <b>Top Countries</b> and tap on any country.
              </div>
            )}
          </div>
        )}
      </div>

      {isViewingMyCountry && displayedCountry && (
        <GuildChatModal
          isOpen={isChatOpen}
          country={displayedCountry}
          telegramId={String(user.telegram_id)}
          onClose={() => setIsChatOpen(false)}
        />
      )}
    </div>
  );
}
