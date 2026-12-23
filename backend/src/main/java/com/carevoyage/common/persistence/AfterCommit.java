package com.carevoyage.common.persistence;

import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** For everything that must not see the state before the change, such as clearing a cache. */
public final class AfterCommit {
    private AfterCommit() {
    }

    /** Waits until the changes of this request are stored. Outside of a transaction it runs at once. */
    public static void run(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }
}
