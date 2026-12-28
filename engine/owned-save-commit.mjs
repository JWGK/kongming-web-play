// Shared verified manual/suspend commit. Route adapters retain receipt, frontier,
// native codec/bank, owner identity and diagnostic authority. Never use for free
// rewards or transfer/import paths, which do not retire the suspend record.
export function commitOwnedSaveWrite(q, {
  scope, receipts, kind, bank, storage, quickKey, session, assert,
  assertFrontier, sameIdentity, readIdentity, invalidate, describe,
  setCurrent, setUnknown, readUnknown, unknownCode, normalizeError = error => error
}) {
  return scope(H => {
    let C = receipts.get(q);
    (assert(C, "Foreign or consumed "+kind+" bank receipt"), receipts.delete(q), C.checkBank = H, setCurrent(C));
    let ve = !1;
    try {
      assertFrontier?.();
      let je = bank.commit(C.token);
      (ve = !0, H(), C.displaySave && session.consumeDisplaySave(C.displaySave, {
        outerPrevious: C.previous,
        innerAdmissionIdentity: C.innerAdmissionIdentity
      }), invalidate(C.key));
      let ze = je.channel !== "suspend", Qe = null;
      if (je.channel === "manual" && C.quickPrevious === null) try {
        let St = C.methods.get.call(storage, quickKey);
        (H(), assert(sameIdentity(C.identity, readIdentity().values) && St === null, "New quick record or changed owner after manual preparation"), H());
      } catch {
        (ze = !1, Qe = "suspend_cleanup_failed");
      }
      if (je.channel === "manual" && C.quickPrevious !== null) {
        let St = {
          key: quickKey,
          previous: C.quickPrevious,
          checkCurrent: C.checkCurrent,
          checkBank: H,
          identity: C.identity,
          methods: C.methods
        };
        try {
          let wt = bank.prepareDelete({
            key: quickKey,
            expectedPrevious: C.quickPrevious,
            confirmed: !0
          });
          (setCurrent(St), bank.commit(wt), invalidate(quickKey));
        } catch {
          (ze = !1, Qe = "suspend_cleanup_failed", bank.status().unknownWrite && (setUnknown(St)));
        } finally {
          setCurrent(C);
        }
      }
      return {
        exists: je.kind === "write",
        valid: !0,
        saved: je.kind === "write",
        ...describe(C),
        suspendCleared: ze,
        warning: Qe,
        cleanupOutcomeUnknown: Qe !== null && readUnknown()?.key === quickKey
      };
    } catch (je) {
      if ((C.displaySave && session.discardDisplaySave(C.displaySave), (bank.status().unknownWrite || ve) && (setUnknown(C), ve))) {
        let ze = new Error(kind+" display acknowledgement failed after physical write", {
          cause: je
        });
        throw (ze.code = unknownCode, ze);
      }
      throw normalizeError(je);
    } finally {
      (setCurrent(null), invalidate(C.key));
    }
  });
}
