import React from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import PrimaryButton from './PrimaryButton';
import { Colors, Font, Radius, Spacing, Shadow } from '../theme';

const NOTICE_CONFIG = {
    OWNER_PRO_EXPIRED: {
        icon: 'lock',
        iconBg: Colors.warningBg,
        iconColor: Colors.warning,
        title: "Owner's Pro Plan Ended",
        defaultMessage:
            "Sorry, your owner's Pro subscription has ended. Please ask your owner to renew the plan in order to use BizFolio.",
        hint: "Manager access is only available while the workshop owner has an active Pro subscription.",
    },
    OWNER_INACTIVE: {
        icon: 'slash',
        iconBg: Colors.dangerBg,
        iconColor: Colors.danger,
        title: 'Owner Account Inactive',
        defaultMessage:
            "Your workshop owner's account is inactive. Please contact the owner.",
        hint: null,
    },
    OWNER_DELETED: {
        icon: 'trash-2',
        iconBg: Colors.dangerBg,
        iconColor: Colors.danger,
        title: 'Workshop Account Deleted',
        defaultMessage:
            "The workshop owner's account has been deleted. This manager account is no longer valid.",
        hint: null,
    },
    OWNER_NOT_FOUND: {
        icon: 'alert-triangle',
        iconBg: Colors.dangerBg,
        iconColor: Colors.danger,
        title: 'Workshop Owner Not Found',
        defaultMessage: 'Your workshop owner could not be found.',
        hint: null,
    },
};

export default function ManagerAccessModal({ notice, onDismiss }) {
    if (!notice) return null;

    const cfg = NOTICE_CONFIG[notice.code] || NOTICE_CONFIG.OWNER_PRO_EXPIRED;
    const message = notice.message || cfg.defaultMessage;

    return (
        <Modal
            visible={!!notice}
            transparent
            animationType="fade"
            onRequestClose={onDismiss}
        >
            <View style={styles.overlay}>
                <View style={styles.card}>
                    <View style={[styles.iconCircle, { backgroundColor: cfg.iconBg }]}>
                        <Feather name={cfg.icon} size={28} color={cfg.iconColor} />
                    </View>

                    <Text style={styles.title}>{cfg.title}</Text>
                    <Text style={styles.message}>{message}</Text>

                    {cfg.hint ? (
                        <View style={styles.hintBox}>
                            <Feather name="info" size={14} color={Colors.textSecondary} />
                            <Text style={styles.hintText}>{cfg.hint}</Text>
                        </View>
                    ) : null}

                    <PrimaryButton
                        title="OK, Got It"
                        onPress={onDismiss}
                        style={styles.button}
                    />
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.58)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl,
    },
    card: {
        width: '100%',
        maxWidth: 380,
        backgroundColor: Colors.surface,
        borderRadius: Radius.xl,
        padding: Spacing.xl,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Colors.cardBorder,
        ...Shadow.md,
    },
    iconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.lg,
    },
    title: {
        fontSize: Font.xl,
        fontWeight: '800',
        color: Colors.textPrimary,
        textAlign: 'center',
        marginBottom: Spacing.sm,
    },
    message: {
        fontSize: Font.sm,
        color: Colors.textSecondary,
        textAlign: 'center',
        lineHeight: 21,
        marginBottom: Spacing.lg,
    },
    hintBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: Spacing.sm,
        backgroundColor: Colors.bg,
        borderRadius: Radius.md,
        padding: Spacing.md,
        marginBottom: Spacing.lg,
        width: '100%',
    },
    hintText: {
        flex: 1,
        fontSize: Font.xs,
        color: Colors.textSecondary,
        lineHeight: 17,
    },
    button: {
        width: '100%',
    },
});
