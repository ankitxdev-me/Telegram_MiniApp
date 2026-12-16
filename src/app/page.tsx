"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useWalletState } from "@/hooks/useWalletState";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";
import { HomeSection } from "@/components/sections/HomeSection";
import { TasksSection } from "@/components/sections/TasksSection";
import { CountrySection } from "@/components/sections/CountrySection";
import { ReferSection } from "@/components/sections/ReferSection";
import { WithdrawSection } from "@/components/sections/WithdrawSection";
import { NFTSection } from "@/components/sections/NFTSection";
import { Toast } from "@/components/interactions/Toast";
import { Confetti } from "@/components/interactions/Confetti";
import { JoinCountryModal } from "@/components/interactions/JoinCountryModal";
import { WithdrawConfirmModal } from "@/components/interactions/WithdrawConfirmModal";
import { TransactionsModal } from "@/components/interactions/TransactionsModal";
import { WithdrawalsHistoryModal } from "@/components/interactions/WithdrawalsHistoryModal";
import { AlertModal } from "@/components/interactions/AlertModal";
import { MandatoryChannelsModal } from "@/components/interactions/MandatoryChannelsModal";
import { SocialVerifyModal } from "@/components/interactions/SocialVerifyModal";
import { StartupNoticeModal } from "@/components/interactions/StartupNoticeModal";
import { TelegramOnlyGate } from "@/components/interactions/TelegramOnlyGate";
import { ChristmasGarland } from "@/components/decorations/ChristmasGarland";
import { FallingSnow } from "@/components/decorations/FallingSnow";
import { AdminPanel } from "@/components/admin/AdminPanel";

export default function CountryWalletApp() {
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const {
    currentTab,
    setCurrentTab,
    user,
    settings,
    setSettings,
    categories,
    checkin,
    tasks,
    countries,
    guildMembers,
    transactions,
    withdrawals,
    referralStats,
    globalLeaderboard,
    countryLeaderboard,
    nfts,
    userNfts,
    nftOwners,
    isBalanceHidden,
    visitingTasks,
    toastMessage,
    confettiState,
    joiningCountry,
    isJoinModalOpen,
    isJoinLoading,
    withdrawReview,
    isTransactionsModalOpen,
    isWithdrawalsModalOpen,
    isBrowserBlocked,
    isAuthenticating,
    sessionToken,
    alertModal,
    mandatoryChannelsModal,
    setMandatoryChannelsModal,
    verifyMandatoryAccess,
    setConfettiState,
    setIsJoinModalOpen,
    setWithdrawReview,
    setIsTransactionsModalOpen,
    setIsWithdrawalsModalOpen,
    setAlertModal,
    showToast,
    toggleHideBalance,
    refreshAll,
    claimCheckin,
    handleTaskAction,
    socialVerifyTask,
    setSocialVerifyTask,
    completeSocialVerifyTask,
    submitSocialVerifyReview,
    openJoinCountryModal,
    confirmJoinCountry,
    handleCopyReferralLink,
    handleShareTelegram,
    handleNativeShare,
    handleRequestWithdraw,
    handleConfirmWithdraw,
    submitDirectWithdraw,
    saveWalletToBackend,
    createNftOrder,
    confirmNftOrder,
  } = useWalletState();

  useEffect(() => {
    setMounted(true);
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  // 1. If detected as standalone browser without Telegram authentication, block immediately!
  if (isBrowserBlocked) {
    return <TelegramOnlyGate onRetry={refreshAll} />;
  }

  // 2. While authenticating or mounting, show only the festive splash screen
  if (!mounted || isAuthenticating) {
    return (
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_50%_35%,#391513,#0B0808_70%)] flex flex-col items-center justify-center z-[999] gap-3.5">
        <Image
          src="/assets/country_wallet_logo.webp"
          alt="CHRISTMAS WALLET"
          width={230}
          height={100}
          className="w-[230px] object-contain animate-floaty drop-shadow-[0_4px_24px_rgba(215,25,32,0.35)]"
          priority
        />
        <div className="w-[180px] h-1.5 rounded-full bg-white/10 overflow-hidden">
          <span className="block h-full w-[40%] rounded-full bg-gradient-to-r from-[var(--g)] to-[var(--gold)] animate-[ls_1.2s_ease-in-out_infinite_alternate]" />
        </div>
      </div>
    );
  }

  return (
    <main className="w-full h-full min-h-[100dvh] bg-[var(--bg)] overflow-hidden relative">
      {/* Subtle Falling Snow Ambient Layer */}
      <FallingSnow />

      {/* Preloader overlay (fading out smoothly) */}
      {isLoading && (
        <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_50%_35%,#391513,#0B0808_70%)] flex flex-col items-center justify-center z-[999] gap-3.5 transition-opacity duration-300">
          <Image
            src="/assets/country_wallet_logo.webp"
            alt="CHRISTMAS WALLET"
            width={230}
            height={100}
            className="w-[230px] object-contain animate-floaty drop-shadow-[0_4px_24px_rgba(215,25,32,0.3)]"
            priority
          />
          <div className="w-[180px] h-1.5 rounded-full bg-white/10 overflow-hidden">
            <span className="block h-full w-[40%] rounded-full bg-gradient-to-r from-[var(--g)] to-[var(--gold)] animate-[ls_1.2s_ease-in-out_infinite_alternate]" />
          </div>
        </div>
      )}

      {/* Main Mini-App Shell */}
      <div className="app-container">
        {/* Festive Pine Garland & Hanging Lights */}
        <ChristmasGarland />

        {/* Header */}
        <Header
          currentTab={currentTab}
          onGoTab={setCurrentTab}
          onRefresh={refreshAll}
          isAdmin={Boolean(user?.is_admin && sessionToken && !isBrowserBlocked)}
          onOpenAdmin={() => setIsAdminOpen(true)}
        />

        {/* Viewport for Pages */}
        <div className="pages-viewport">
          {/* 1. Home Tab */}
          <div
            className={`page-container ${
              currentTab === "home" ? "block animate-pageIn" : "hidden"
            }`}
          >
            <HomeSection
              user={user}
              tasks={tasks}
              checkin={checkin}
              transactions={transactions}
              isBalanceHidden={isBalanceHidden}
              onToggleHideBalance={toggleHideBalance}
              onGoTab={setCurrentTab}
              onOpenTransactionsModal={() => setIsTransactionsModalOpen(true)}
              onTaskAction={handleTaskAction}
              onClaimCheckin={claimCheckin}
              visitingTasks={visitingTasks}
            />
          </div>

          {/* 2. Tasks Tab */}
          <div
            className={`page-container ${
              currentTab === "tasks" ? "block animate-pageIn" : "hidden"
            }`}
          >
            <TasksSection
              user={user}
              settings={settings}
              tasks={tasks}
              checkin={checkin}
              categories={categories}
              onTaskAction={handleTaskAction}
              onClaimCheckin={claimCheckin}
              showToast={showToast}
              visitingTasks={visitingTasks}
            />
          </div>

          {/* 3. Country Tab */}
          <div
            className={`page-container ${
              currentTab === "country" ? "block animate-pageIn" : "hidden"
            }`}
          >
            <CountrySection
              user={user}
              countries={countries}
              guildMembers={guildMembers}
              onAskJoin={openJoinCountryModal}
            />
          </div>

          {/* 4. Refer Tab */}
          <div
            className={`page-container ${
              currentTab === "refer" ? "block animate-pageIn" : "hidden"
            }`}
          >
            <ReferSection
              user={user}
              settings={settings}
              globalLeaderboard={globalLeaderboard}
              countryLeaderboard={countryLeaderboard}
              referralStats={referralStats}
              onCopyLink={handleCopyReferralLink}
              onShareTelegram={handleShareTelegram}
              onNativeShare={handleNativeShare}
            />
          </div>

          {/* 5. Withdraw Tab */}
          <div
            className={`page-container ${
              currentTab === "withdraw" ? "block animate-pageIn" : "hidden"
            }`}
          >
            <WithdrawSection
              user={user}
              settings={settings}
              withdrawals={withdrawals}
              onOpenWithdrawalsModal={() => setIsWithdrawalsModalOpen(true)}
              onRequestWithdraw={handleRequestWithdraw}
              onSubmitDirectWithdraw={submitDirectWithdraw}
              onSaveWallet={saveWalletToBackend}
              showToast={showToast}
            />
          </div>

          {/* 6. NFT Program Page */}
          <div
            className={`page-container ${
              currentTab === "nft" ? "block animate-pageIn" : "hidden"
            }`}
          >
            <NFTSection
              user={user}
              nfts={nfts}
              userNfts={userNfts}
              nftOwners={nftOwners}
              onGoTab={setCurrentTab}
              onSaveWallet={saveWalletToBackend}
              onCreateOrder={createNftOrder}
              onConfirmOrder={confirmNftOrder}
              onShowAlert={(title, message, icon) =>
                setAlertModal({ isOpen: true, title, message, icon: icon || "⚠️" })
              }
              showToast={showToast}
            />
          </div>
        </div>

        {/* Bottom Navigation */}
        <BottomNav currentTab={currentTab} onGoTab={setCurrentTab} />

        {/* Feedback / Micro-Interactions */}
        <Toast
          message={toastMessage?.message || null}
          type={toastMessage?.type || ""}
        />

        <Confetti
          active={confettiState.active}
          x={confettiState.x}
          y={confettiState.y}
          onDone={() => setConfettiState({ active: false })}
        />

        {/* Modal Bottom Sheets */}
        <JoinCountryModal
          country={joiningCountry}
          isOpen={isJoinModalOpen}
          loading={isJoinLoading}
          onClose={() => setIsJoinModalOpen(false)}
          onConfirm={confirmJoinCountry}
        />

        <WithdrawConfirmModal
          isOpen={withdrawReview.isOpen}
          loading={withdrawReview.loading}
          amount={withdrawReview.amount}
          fee={withdrawReview.fee}
          receiveAmount={withdrawReview.receiveAmount}
          walletAddress={withdrawReview.address}
          onClose={() => setWithdrawReview((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={handleConfirmWithdraw}
        />

        <TransactionsModal
          isOpen={isTransactionsModalOpen}
          transactions={transactions}
          onClose={() => setIsTransactionsModalOpen(false)}
        />

        <WithdrawalsHistoryModal
          isOpen={isWithdrawalsModalOpen}
          withdrawals={withdrawals}
          onClose={() => setIsWithdrawalsModalOpen(false)}
        />

        <AlertModal
          isOpen={alertModal.isOpen}
          icon={alertModal.icon}
          title={alertModal.title}
          message={alertModal.message}
          onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        />

        <SocialVerifyModal
          task={socialVerifyTask}
          onClose={() => setSocialVerifyTask(null)}
          onComplete={submitSocialVerifyReview}
        />

        <StartupNoticeModal
          settings={settings}
          isReady={!isAuthenticating && !isBrowserBlocked}
        />

        <MandatoryChannelsModal
          isOpen={mandatoryChannelsModal.isOpen}
          mode={mandatoryChannelsModal.mode}
          loading={mandatoryChannelsModal.loading}
          onClose={() => {
            if (mandatoryChannelsModal.mode !== "app_access") {
              setMandatoryChannelsModal((prev) => ({ ...prev, isOpen: false }));
            }
          }}
          channels={mandatoryChannelsModal.channels}
          onRetryClaim={() => {
            if (mandatoryChannelsModal.mode === "app_access") {
              verifyMandatoryAccess();
            } else {
              claimCheckin();
            }
          }}
          onGoToTasks={
            mandatoryChannelsModal.mode === "app_access"
              ? undefined
              : () => {
                  setMandatoryChannelsModal((prev) => ({ ...prev, isOpen: false }));
                  setCurrentTab("tasks");
                }
          }
        />

        {/* Master Admin Panel (Only for Verified Admins with Valid Session) */}
        {isAdminOpen && user?.is_admin && sessionToken && (
          <AdminPanel
            user={user}
            sessionToken={sessionToken}
            onClose={() => {
              setIsAdminOpen(false);
              refreshAll();
            }}
            onSettingsUpdated={(newSettings) => {
              if (newSettings) setSettings(newSettings);
            }}
          />
        )}
      </div>
    </main>
  );
}

