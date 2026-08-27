import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Modal,
  TextInput,
  Alert,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

// COLE A SUA URL DO APPS SCRIPT AQUI:
const API_URL =
  "https://script.google.com/macros/s/AKfycby9oxo5RseG2tOUab79mrijZmhw4rZ9-wh12f3LoDV9MekTRDtbZPyESRSgHGZ99dHodg/exec";

export interface AccountItem {
  id: string;
  name: string;
  type: "checking" | "credit" | "cash";
  color: string;
  limit?: number;
  initialBalance: number;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  accountId: string;
  date: string;
  status: "paid" | "pending";
  icon: keyof typeof Ionicons.glyphMap;
  installmentGroupId?: string;
  installmentNumber?: number;
  totalInstallments?: number;
}

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const CATEGORY_COLORS: { [key: string]: string } = {
  Alimentação: "#F59E0B",
  Transporte: "#3B82F6",
  Moradia: "#8B5CF6",
  Saúde: "#EF4444",
  Lazer: "#EC4899",
  Educação: "#10B981",
  Trabalho: "#06B6D4",
  Outros: "#64748B",
};

const ANDROID_STATUS_BAR_HEIGHT = StatusBar.currentHeight || 24;

export default function App() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "reports">(
    "dashboard",
  );
  const [showBalance, setShowBalance] = useState(true);
  const [loading, setLoading] = useState(false);

  const [modalTxVisible, setModalTxVisible] = useState(false);
  const [modalAccountsVisible, setModalAccountsVisible] = useState(false);
  const [modalNewAccountVisible, setModalNewAccountVisible] = useState(false);

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Formulário Transação
  const [txDescription, setTxDescription] = useState("");
  const [txAmount, setTxAmount] = useState("");
  const [txType, setTxType] = useState<"income" | "expense">("expense");
  const [txCategory, setTxCategory] = useState("Alimentação");
  const [txAccountId, setTxAccountId] = useState("1");
  const [txInstallments, setTxInstallments] = useState("1");

  // Formulário Conta
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<"checking" | "credit" | "cash">(
    "checking",
  );
  const [accLimit, setAccLimit] = useState("");
  const [accColor, setAccColor] = useState("#3B82F6");

  useEffect(() => {
    fetchDataFromDrive();
  }, []);

  const fetchDataFromDrive = async () => {
    setLoading(true);
    try {
      const response = await fetch(API_URL, {
        method: "GET",
        redirect: "follow",
      });
      const data = await response.json();

      if (data.accounts && Array.isArray(data.accounts)) {
        const parsedAcc = data.accounts.map((a: any) => ({
          ...a,
          id: String(a.id),
          initialBalance: parseFloat(String(a.initialBalance)) || 0,
          limit: a.limit ? parseFloat(String(a.limit)) : undefined,
        }));
        setAccounts(parsedAcc);
        if (parsedAcc.length > 0 && !txAccountId) {
          setTxAccountId(parsedAcc[0].id);
        }
      }

      if (data.transactions && Array.isArray(data.transactions)) {
        const parsedTx: Transaction[] = data.transactions.map((t: any) => {
          let cleanDate = String(t.date || "").trim();
          if (cleanDate.includes("T")) {
            cleanDate = cleanDate.split("T")[0];
          }
          return {
            id: String(t.id),
            description: String(t.description || ""),
            amount: parseFloat(String(t.amount).replace(",", ".")) || 0,
            type: (t.type === "income" ? "income" : "expense") as
              | "income"
              | "expense",
            category: String(t.category || "Outros"),
            accountId: String(t.accountId || "1"),
            date: cleanDate,
            status: (t.status || "paid") as "paid" | "pending",
            icon: (t.icon ||
              (t.type === "income" ? "cash-outline" : "cart-outline")) as any,
            installmentGroupId: t.installmentGroupId
              ? String(t.installmentGroupId)
              : undefined,
            installmentNumber: t.installmentNumber
              ? parseInt(String(t.installmentNumber), 10)
              : undefined,
            totalInstallments: t.totalInstallments
              ? parseInt(String(t.totalInstallments), 10)
              : undefined,
          };
        });
        setTransactions(parsedTx);
      }
    } catch (e) {
      console.error("Erro ao sincronizar dados do Google Drive:", e);
      Alert.alert(
        "Erro de Conexão",
        "Não foi possível recuperar os dados da sua planilha.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePreviousMonth = () => {
    setSelectedDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
    );
  };

  const handleNextMonth = () => {
    setSelectedDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
    );
  };

  const getFormattedMonthYear = () => {
    return `${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`;
  };

  const filteredTransactions = transactions.filter((t) => {
    if (!t.date) return false;
    const txDate = new Date(t.date + "T00:00:00");
    return (
      txDate.getMonth() === selectedDate.getMonth() &&
      txDate.getFullYear() === selectedDate.getFullYear()
    );
  });

  const totalIncome = filteredTransactions
    .filter((t) => t.type === "income")
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalExpense = filteredTransactions
    .filter((t) => t.type === "expense")
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalBalance = totalIncome - totalExpense;

  const calculateAccountBalance = (acc: AccountItem) => {
    const accTx = transactions.filter(
      (t) => String(t.accountId) === String(acc.id),
    );
    const income = accTx
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = accTx
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + t.amount, 0);
    return (parseFloat(String(acc.initialBalance)) || 0) + income - expense;
  };

  const expenseTransactions = filteredTransactions.filter(
    (t) => t.type === "expense",
  );
  const categoryStats = expenseTransactions.reduce(
    (acc, item) => {
      const cat = item.category || "Outros";
      if (!acc[cat]) {
        acc[cat] = { total: 0, count: 0 };
      }
      acc[cat].total += item.amount;
      acc[cat].count += 1;
      return acc;
    },
    {} as { [key: string]: { total: number; count: number } },
  );

  const categoryList = Object.keys(categoryStats)
    .map((categoryName) => {
      const data = categoryStats[categoryName];
      const percentage =
        totalExpense > 0 ? (data.total / totalExpense) * 100 : 0;
      return {
        name: categoryName,
        total: data.total,
        count: data.count,
        percentage,
        color: CATEGORY_COLORS[categoryName] || "#64748B",
      };
    })
    .sort((a, b) => b.total - a.total);

  const selectedAccountInForm = accounts.find((a) => a.id === txAccountId);

  const handleAddTransaction = async () => {
    if (!txDescription.trim() || !txAmount.trim()) {
      Alert.alert("Atenção", "Informe a descrição e o valor.");
      return;
    }

    const totalVal = parseFloat(txAmount.replace(",", "."));
    if (isNaN(totalVal) || totalVal <= 0) {
      Alert.alert("Valor inválido", "Digite um valor numérico correto.");
      return;
    }

    const parsedInstallments = parseInt(txInstallments, 10) || 1;
    const isCredit =
      selectedAccountInForm?.type === "credit" && txType === "expense";
    const numInstallments =
      isCredit && parsedInstallments > 1 ? parsedInstallments : 1;

    const installmentAmount = parseFloat(
      (totalVal / numInstallments).toFixed(2),
    );
    const newTxList: Transaction[] = [];
    const groupId = numInstallments > 1 ? `group_${Date.now()}` : "";

    const baseYear = selectedDate.getFullYear();
    const baseMonth = selectedDate.getMonth();
    const baseDay = new Date().getDate();

    for (let i = 0; i < numInstallments; i++) {
      const targetDate = new Date(baseYear, baseMonth + i, baseDay);
      const y = targetDate.getFullYear();
      const m = String(targetDate.getMonth() + 1).padStart(2, "0");
      const d = String(targetDate.getDate()).padStart(2, "0");
      const dateStr = `${y}-${m}-${d}`;

      const desc =
        numInstallments > 1
          ? `${txDescription.trim()} (${i + 1}/${numInstallments})`
          : txDescription.trim();

      newTxList.push({
        id: `${Date.now()}_${i}`,
        description: desc,
        amount: installmentAmount,
        type: txType,
        category: txCategory.trim() || "Outros",
        accountId: txAccountId,
        date: dateStr,
        status: "paid",
        icon:
          txType === "income" ? "trending-up-outline" : "trending-down-outline",
        installmentGroupId: groupId,
        installmentNumber: i + 1,
        totalInstallments: numInstallments,
      });
    }

    // Atualização otimista na tela
    setTransactions([...newTxList, ...transactions]);
    setModalTxVisible(false);
    setTxDescription("");
    setTxAmount("");
    setTxInstallments("1");

    // Salva no Google Drive
    try {
      await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "add_transactions",
          transactions: newTxList,
        }),
      });
    } catch (e) {
      console.error("Erro ao enviar para o Drive", e);
    }
  };

  const handleDeleteTransaction = (tx: Transaction) => {
    const isGroup = !!tx.installmentGroupId;
    Alert.alert(
      isGroup ? "Excluir Parcelamento" : "Excluir Lançamento",
      isGroup
        ? "Deseja excluir apenas esta parcela ou todas as parcelas da compra?"
        : "Deseja realmente remover esta transação?",
      [
        { text: "Cancelar", style: "cancel" },
        ...(isGroup
          ? [
              {
                text: "Apenas Esta",
                style: "destructive" as const,
                onPress: async () => {
                  setTransactions(transactions.filter((t) => t.id !== tx.id));
                  await fetch(API_URL, {
                    method: "POST",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: JSON.stringify({
                      action: "delete_transaction",
                      id: tx.id,
                    }),
                  });
                },
              },
              {
                text: "Todas as Parcelas",
                style: "destructive" as const,
                onPress: async () => {
                  setTransactions(
                    transactions.filter(
                      (t) => t.installmentGroupId !== tx.installmentGroupId,
                    ),
                  );
                  await fetch(API_URL, {
                    method: "POST",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: JSON.stringify({
                      action: "delete_transaction",
                      installmentGroupId: tx.installmentGroupId,
                    }),
                  });
                },
              },
            ]
          : [
              {
                text: "Excluir",
                style: "destructive" as const,
                onPress: async () => {
                  setTransactions(transactions.filter((t) => t.id !== tx.id));
                  await fetch(API_URL, {
                    method: "POST",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: JSON.stringify({
                      action: "delete_transaction",
                      id: tx.id,
                    }),
                  });
                },
              },
            ]),
      ],
    );
  };

  const handleAddAccount = async () => {
    if (!accName.trim()) {
      Alert.alert("Atenção", "Informe o nome da conta ou cartão.");
      return;
    }

    const newAcc: AccountItem = {
      id: Date.now().toString(),
      name: accName.trim(),
      type: accType,
      color: accColor,
      initialBalance: 0,
      limit:
        accType === "credit" ? parseFloat(accLimit.replace(",", ".")) || 0 : 0,
    };

    setAccounts([...accounts, newAcc]);
    setModalNewAccountVisible(false);
    setAccName("");
    setAccLimit("");

    try {
      await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "add_account",
          account: newAcc,
        }),
      });
    } catch (e) {
      console.error("Erro ao salvar conta no Drive", e);
    }
  };

  const formatCurrency = (val: number) => {
    return val.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  const formatDateDisplay = (dateStr: string) => {
    if (!dateStr) return "";
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}`;
    }
    return dateStr;
  };

  const getAccountName = (id: string) => {
    const found = accounts.find((a) => String(a.id) === String(id));
    return found ? found.name : "Conta Padrão";
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#0B132B"
        translucent={false}
      />

      {/* TOP BAR */}
      <View style={styles.topBar}>
        <View style={styles.monthSelector}>
          <TouchableOpacity
            onPress={handlePreviousMonth}
            style={styles.arrowButton}
          >
            <Ionicons name="chevron-back" size={22} color="#6FFFE9" />
          </TouchableOpacity>
          <Text style={styles.monthText}>{getFormattedMonthYear()}</Text>
          <TouchableOpacity
            onPress={handleNextMonth}
            style={styles.arrowButton}
          >
            <Ionicons name="chevron-forward" size={22} color="#6FFFE9" />
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <TouchableOpacity onPress={fetchDataFromDrive}>
            <Ionicons name="sync-outline" size={20} color="#6FFFE9" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowBalance(!showBalance)}>
            <Ionicons
              name={showBalance ? "eye-outline" : "eye-off-outline"}
              size={22}
              color="#A5B4FC"
            />
          </TouchableOpacity>
        </View>
      </View>

      {loading && (
        <View style={styles.loadingBar}>
          <ActivityIndicator size="small" color="#10B981" />
          <Text style={styles.loadingText}>
            Sincronizando com Google Drive...
          </Text>
        </View>
      )}

      {/* ABA 1: DASHBOARD PRINCIPAL */}
      {activeTab === "dashboard" ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
        >
          <View style={styles.mainCard}>
            <Text style={styles.mainCardLabel}>
              Saldo de {MONTH_NAMES[selectedDate.getMonth()]}
            </Text>
            <Text
              style={[
                styles.mainCardValue,
                { color: totalBalance >= 0 ? "#10B981" : "#EF4444" },
              ]}
            >
              {showBalance ? formatCurrency(totalBalance) : "R$ ••••••"}
            </Text>

            <View style={styles.summaryRow}>
              <View style={styles.summaryCol}>
                <View style={styles.summaryBadgeIncome}>
                  <Ionicons name="arrow-down" size={14} color="#10B981" />
                  <Text style={styles.badgeTextIncome}>Receitas</Text>
                </View>
                <Text style={styles.incomeNumber}>
                  {showBalance ? formatCurrency(totalIncome) : "R$ •••"}
                </Text>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryCol}>
                <View style={styles.summaryBadgeExpense}>
                  <Ionicons name="arrow-up" size={14} color="#EF4444" />
                  <Text style={styles.badgeTextExpense}>Despesas</Text>
                </View>
                <Text style={styles.expenseNumber}>
                  {showBalance ? formatCurrency(totalExpense) : "R$ •••"}
                </Text>
              </View>
            </View>
          </View>

          {/* CONTAS */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Contas e Cartões</Text>
            <TouchableOpacity onPress={() => setModalAccountsVisible(true)}>
              <Text style={styles.linkText}>Gerenciar</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.cardsScroll}
          >
            {accounts.map((acc) => {
              const currentBal = calculateAccountBalance(acc);
              return (
                <View
                  key={acc.id}
                  style={[
                    styles.miniWalletCard,
                    { borderLeftColor: acc.color },
                  ]}
                >
                  <Ionicons
                    name={
                      acc.type === "credit"
                        ? "card-outline"
                        : acc.type === "cash"
                          ? "cash-outline"
                          : "wallet-outline"
                    }
                    size={20}
                    color={acc.color}
                  />
                  <Text style={styles.walletName} numberOfLines={1}>
                    {acc.name}
                  </Text>
                  <Text style={styles.walletBalance}>
                    {showBalance ? formatCurrency(currentBal) : "R$ •••"}
                  </Text>
                  {acc.type === "credit" && acc.limit ? (
                    <Text style={styles.walletLimit}>
                      Limite: {formatCurrency(acc.limit)}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>

          {/* LANÇAMENTOS */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Lançamentos ({MONTH_NAMES[selectedDate.getMonth()]})
            </Text>
            <Text style={styles.counterText}>
              {filteredTransactions.length} registros
            </Text>
          </View>

          {filteredTransactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={44} color="#94A3B8" />
              <Text style={styles.emptyStateTitle}>
                Nenhum registro neste mês
              </Text>
              <Text style={styles.emptyStateSub}>
                Clique no botão + abaixo para cadastrar
              </Text>
            </View>
          ) : (
            filteredTransactions.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.txRow}
                onLongPress={() => handleDeleteTransaction(item)}
              >
                <View style={styles.txLeft}>
                  <View
                    style={[
                      styles.txIconBox,
                      {
                        backgroundColor:
                          item.type === "income"
                            ? "rgba(16, 185, 129, 0.12)"
                            : "rgba(239, 68, 68, 0.12)",
                      },
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={item.type === "income" ? "#10B981" : "#EF4444"}
                    />
                  </View>
                  <View>
                    <Text style={styles.txTitle}>{item.description}</Text>
                    <Text style={styles.txSub}>
                      {item.category} • {getAccountName(item.accountId)} •{" "}
                      {formatDateDisplay(item.date)}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.txValue,
                    { color: item.type === "income" ? "#10B981" : "#1E293B" },
                  ]}
                >
                  {item.type === "income" ? "+" : "-"}{" "}
                  {formatCurrency(item.amount)}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      ) : (
        /* ABA 2: RELATÓRIOS */
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
        >
          <View style={styles.reportHeaderCard}>
            <Text style={styles.reportHeaderLabel}>
              Total de Despesas no Mês
            </Text>
            <Text style={styles.reportHeaderValue}>
              {formatCurrency(totalExpense)}
            </Text>
            <Text style={styles.reportHeaderSub}>
              {expenseTransactions.length} despesas em {categoryList.length}{" "}
              categorias
            </Text>
          </View>

          {totalExpense > 0 && (
            <View style={styles.progressBarContainer}>
              {categoryList.map((cat, index) => (
                <View
                  key={index}
                  style={{
                    width: `${cat.percentage}%`,
                    backgroundColor: cat.color,
                    height: 12,
                  }}
                />
              ))}
            </View>
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Divisão por Categoria</Text>
          </View>

          {categoryList.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="pie-chart-outline" size={44} color="#94A3B8" />
              <Text style={styles.emptyStateTitle}>
                Nenhuma despesa para exibir
              </Text>
              <Text style={styles.emptyStateSub}>
                Adicione despesas neste mês para ver os gráficos
              </Text>
            </View>
          ) : (
            categoryList.map((cat, idx) => (
              <View key={idx} style={styles.categoryReportCard}>
                <View style={styles.categoryReportTop}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <View
                      style={[styles.colorDot, { backgroundColor: cat.color }]}
                    />
                    <Text style={styles.categoryReportName}>{cat.name}</Text>
                    <Text style={styles.categoryReportCount}>
                      ({cat.count}x)
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.categoryReportValue}>
                      {formatCurrency(cat.total)}
                    </Text>
                    <Text style={styles.categoryReportPercent}>
                      {cat.percentage.toFixed(1)}%
                    </Text>
                  </View>
                </View>

                <View style={styles.categoryTrack}>
                  <View
                    style={[
                      styles.categoryFill,
                      {
                        width: `${cat.percentage}%`,
                        backgroundColor: cat.color,
                      },
                    ]}
                  />
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* BOTÃO FLUTUANTE */}
      {activeTab === "dashboard" && (
        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.85}
          onPress={() => setModalTxVisible(true)}
        >
          <Ionicons name="add" size={30} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      {/* BOTTOM TABS */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab("dashboard")}
        >
          <Ionicons
            name={activeTab === "dashboard" ? "home" : "home-outline"}
            size={22}
            color={activeTab === "dashboard" ? "#10B981" : "#94A3B8"}
          />
          <Text
            style={[
              styles.navLabel,
              { color: activeTab === "dashboard" ? "#10B981" : "#94A3B8" },
            ]}
          >
            Início
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab("reports")}
        >
          <Ionicons
            name={activeTab === "reports" ? "pie-chart" : "pie-chart-outline"}
            size={22}
            color={activeTab === "reports" ? "#10B981" : "#94A3B8"}
          />
          <Text
            style={[
              styles.navLabel,
              { color: activeTab === "reports" ? "#10B981" : "#94A3B8" },
            ]}
          >
            Relatórios
          </Text>
        </TouchableOpacity>
      </View>

      {/* MODAL: GERENCIAR CONTAS */}
      <Modal
        visible={modalAccountsVisible}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalBg}>
          <View style={[styles.modalBody, { maxHeight: "85%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Minhas Contas e Cartões</Text>
              <TouchableOpacity onPress={() => setModalAccountsVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 320 }}
            >
              {accounts.map((acc) => (
                <View key={acc.id} style={styles.accountManageItem}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <View
                      style={[styles.colorDot, { backgroundColor: acc.color }]}
                    />
                    <View>
                      <Text style={styles.accountManageName}>{acc.name}</Text>
                      <Text style={styles.accountManageType}>
                        {acc.type === "checking"
                          ? "Conta Corrente"
                          : acc.type === "credit"
                            ? "Cartão de Crédito"
                            : "Carteira Física"}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={styles.addNewAccountBtn}
              onPress={() => setModalNewAccountVisible(true)}
            >
              <Ionicons name="add-circle-outline" size={20} color="#3B82F6" />
              <Text style={styles.addNewAccountText}>
                Cadastrar Nova Conta / Cartão
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: NOVA CONTA */}
      <Modal
        visible={modalNewAccountVisible}
        animationType="fade"
        transparent={true}
      >
        <View style={styles.modalBg}>
          <View style={styles.modalBody}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nova Conta / Cartão</Text>
              <TouchableOpacity
                onPress={() => setModalNewAccountVisible(false)}
              >
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Tipo</Text>
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  accType === "checking" && styles.segmentBtnChecking,
                ]}
                onPress={() => {
                  setAccType("checking");
                  setAccColor("#3B82F6");
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    accType === "checking" && styles.segmentTextActive,
                  ]}
                >
                  Conta
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  accType === "credit" && styles.segmentBtnCredit,
                ]}
                onPress={() => {
                  setAccType("credit");
                  setAccColor("#8B5CF6");
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    accType === "credit" && styles.segmentTextActive,
                  ]}
                >
                  Cartão
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  accType === "cash" && styles.segmentBtnCash,
                ]}
                onPress={() => {
                  setAccType("cash");
                  setAccColor("#10B981");
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    accType === "cash" && styles.segmentTextActive,
                  ]}
                >
                  Carteira
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Nome da Conta / Banco</Text>
            <TextInput
              style={styles.inputField}
              placeholder="Ex: Nubank, Inter, Carteira Diária"
              placeholderTextColor="#94A3B8"
              value={accName}
              onChangeText={setAccName}
            />

            {accType === "credit" && (
              <>
                <Text style={styles.fieldLabel}>
                  Limite Total do Cartão (R$)
                </Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="Ex: 3500,00"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={accLimit}
                  onChangeText={setAccLimit}
                />
              </>
            )}

            <TouchableOpacity
              style={styles.saveSubmitBtn}
              onPress={handleAddAccount}
            >
              <Text style={styles.saveSubmitText}>Salvar Conta</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: NOVO LANÇAMENTO */}
      <Modal visible={modalTxVisible} animationType="slide" transparent={true}>
        <View style={styles.modalBg}>
          <View style={styles.modalBody}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Novo Lançamento</Text>
              <TouchableOpacity onPress={() => setModalTxVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.segmentedControl}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  txType === "expense" && styles.segmentBtnExpense,
                ]}
                onPress={() => setTxType("expense")}
              >
                <Text
                  style={[
                    styles.segmentText,
                    txType === "expense" && styles.segmentTextActive,
                  ]}
                >
                  Despesa
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  txType === "income" && styles.segmentBtnIncome,
                ]}
                onPress={() => setTxType("income")}
              >
                <Text
                  style={[
                    styles.segmentText,
                    txType === "income" && styles.segmentTextActive,
                  ]}
                >
                  Receita
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Descrição</Text>
            <TextInput
              style={styles.inputField}
              placeholder="Ex: Smartphone, Mercado, Gasolina"
              placeholderTextColor="#94A3B8"
              value={txDescription}
              onChangeText={setTxDescription}
            />

            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Valor Total (R$)</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="0,00"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={txAmount}
                  onChangeText={setTxAmount}
                />
              </View>

              {selectedAccountInForm?.type === "credit" &&
                txType === "expense" && (
                  <View style={{ width: 110 }}>
                    <Text style={styles.fieldLabel}>Parcelas</Text>
                    <TextInput
                      style={styles.inputField}
                      placeholder="1"
                      placeholderTextColor="#94A3B8"
                      keyboardType="numeric"
                      value={txInstallments}
                      onChangeText={setTxInstallments}
                    />
                  </View>
                )}
            </View>

            {selectedAccountInForm?.type === "credit" &&
              txType === "expense" &&
              parseInt(txInstallments, 10) > 1 &&
              parseFloat(txAmount.replace(",", ".")) > 0 && (
                <View style={styles.installmentPreview}>
                  <Ionicons
                    name="information-circle-outline"
                    size={16}
                    color="#8B5CF6"
                  />
                  <Text style={styles.installmentPreviewText}>
                    {txInstallments}x de{" "}
                    {formatCurrency(
                      parseFloat(txAmount.replace(",", ".")) /
                        parseInt(txInstallments, 10),
                    )}{" "}
                    por mês
                  </Text>
                </View>
              )}

            <Text style={styles.fieldLabel}>Categoria</Text>
            <TextInput
              style={styles.inputField}
              placeholder="Ex: Alimentação, Transporte, Moradia, Lazer, Saúde"
              placeholderTextColor="#94A3B8"
              value={txCategory}
              onChangeText={setTxCategory}
            />

            <Text style={styles.fieldLabel}>Selecionar Conta / Cartão</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 14 }}
            >
              {accounts.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={[
                    styles.accountChip,
                    txAccountId === a.id && {
                      backgroundColor: a.color,
                      borderColor: a.color,
                    },
                  ]}
                  onPress={() => setTxAccountId(a.id)}
                >
                  <Text
                    style={[
                      styles.accountChipText,
                      txAccountId === a.id && {
                        color: "#FFFFFF",
                        fontWeight: "bold",
                      },
                    ]}
                  >
                    {a.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={styles.saveSubmitBtn}
              onPress={handleAddTransaction}
            >
              <Text style={styles.saveSubmitText}>Confirmar Lançamento</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F1F5F9",
  },
  topBar: {
    backgroundColor: "#0B132B",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? ANDROID_STATUS_BAR_HEIGHT + 14 : 20,
    paddingBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  monthSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  arrowButton: {
    padding: 6,
  },
  monthText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 17,
    minWidth: 140,
    textAlign: "center",
  },
  loadingBar: {
    backgroundColor: "#1E293B",
    paddingVertical: 6,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  loadingText: {
    color: "#94A3B8",
    fontSize: 12,
  },
  scroll: {
    padding: 16,
    paddingBottom: 140,
  },
  mainCard: {
    backgroundColor: "#1C2541",
    borderRadius: 18,
    padding: 20,
    marginBottom: 20,
    elevation: 4,
  },
  mainCardLabel: {
    color: "#94A3B8",
    fontSize: 13,
  },
  mainCardValue: {
    fontSize: 30,
    fontWeight: "bold",
    marginVertical: 8,
  },
  summaryRow: {
    flexDirection: "row",
    backgroundColor: "#0B132B",
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    alignItems: "center",
  },
  summaryCol: {
    flex: 1,
  },
  summaryBadgeIncome: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  badgeTextIncome: {
    color: "#10B981",
    fontSize: 12,
    fontWeight: "600",
  },
  incomeNumber: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "bold",
    marginTop: 2,
  },
  summaryBadgeExpense: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  badgeTextExpense: {
    color: "#EF4444",
    fontSize: 12,
    fontWeight: "600",
  },
  expenseNumber: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "bold",
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    height: 30,
    backgroundColor: "#334155",
    marginHorizontal: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1E293B",
  },
  linkText: {
    color: "#3B82F6",
    fontWeight: "600",
    fontSize: 13,
  },
  counterText: {
    color: "#64748B",
    fontSize: 12,
  },
  cardsScroll: {
    marginBottom: 20,
  },
  miniWalletCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginRight: 10,
    width: 150,
    borderLeftWidth: 4,
    elevation: 2,
  },
  walletName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginTop: 6,
  },
  walletBalance: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#0F172A",
    marginTop: 2,
  },
  walletLimit: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 2,
  },
  txRow: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 1,
  },
  txLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  txIconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  txTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
  },
  txSub: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 2,
  },
  txValue: {
    fontSize: 15,
    fontWeight: "bold",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 36,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  emptyStateTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#475569",
    marginTop: 10,
  },
  emptyStateSub: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 4,
  },
  reportHeaderCard: {
    backgroundColor: "#1E293B",
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
  },
  reportHeaderLabel: {
    color: "#94A3B8",
    fontSize: 13,
  },
  reportHeaderValue: {
    color: "#EF4444",
    fontSize: 28,
    fontWeight: "bold",
    marginVertical: 6,
  },
  reportHeaderSub: {
    color: "#CBD5E1",
    fontSize: 13,
  },
  progressBarContainer: {
    flexDirection: "row",
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "#E2E8F0",
    marginBottom: 20,
  },
  categoryReportCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    elevation: 1,
  },
  categoryReportTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  categoryReportName: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#1E293B",
  },
  categoryReportCount: {
    fontSize: 12,
    color: "#94A3B8",
  },
  categoryReportValue: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#1E293B",
  },
  categoryReportPercent: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    marginTop: 2,
  },
  categoryTrack: {
    height: 6,
    backgroundColor: "#F1F5F9",
    borderRadius: 3,
    overflow: "hidden",
  },
  categoryFill: {
    height: "100%",
    borderRadius: 3,
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: Platform.OS === "android" ? 84 : 74,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#059669",
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
  },
  bottomNav: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: Platform.OS === "android" ? 68 : 60,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: "#E2E8F0",
    paddingBottom: Platform.OS === "android" ? 10 : 4,
    elevation: 10,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  navLabel: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
  },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    justifyContent: "flex-end",
  },
  modalBody: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === "android" ? 44 : 24,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#0F172A",
  },
  segmentedControl: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 10,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: "center",
    borderRadius: 8,
  },
  segmentBtnExpense: {
    backgroundColor: "#EF4444",
  },
  segmentBtnIncome: {
    backgroundColor: "#10B981",
  },
  segmentBtnChecking: {
    backgroundColor: "#3B82F6",
  },
  segmentBtnCredit: {
    backgroundColor: "#8B5CF6",
  },
  segmentBtnCash: {
    backgroundColor: "#10B981",
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  segmentTextActive: {
    color: "#FFFFFF",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 4,
  },
  inputField: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0F172A",
    marginBottom: 12,
  },
  installmentPreview: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5F3FF",
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  installmentPreviewText: {
    color: "#8B5CF6",
    fontSize: 13,
    fontWeight: "600",
  },
  saveSubmitBtn: {
    backgroundColor: "#0F172A",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  saveSubmitText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },
  accountManageItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  accountManageName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
  },
  accountManageType: {
    fontSize: 12,
    color: "#94A3B8",
  },
  addNewAccountBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#EFF6FF",
  },
  addNewAccountText: {
    color: "#3B82F6",
    fontWeight: "bold",
    fontSize: 14,
  },
  accountChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  accountChipText: {
    fontSize: 13,
    color: "#475569",
  },
});
