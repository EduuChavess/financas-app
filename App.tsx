import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AccountItem {
  id: string;
  name: string;
  type: 'checking' | 'credit' | 'cash';
  color: string;
  limit?: number;
  initialBalance: number;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  accountId: string;
  date: string;
  status: 'paid' | 'pending';
  icon: keyof typeof Ionicons.glyphMap;
  installmentGroupId?: string;
  installmentNumber?: number;
  totalInstallments?: number;
}

const STORAGE_KEY_TX = '@financas_transacoes_v4';
const STORAGE_KEY_ACCOUNTS = '@financas_contas_v4';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const DEFAULT_ACCOUNTS: AccountItem[] = [
  { id: '1', name: 'Conta Corrente', type: 'checking', color: '#3B82F6', initialBalance: 0 },
  { id: '2', name: 'Cartão de Crédito', type: 'credit', color: '#8B5CF6', limit: 3500, initialBalance: 0 },
  { id: '3', name: 'Carteira Física', type: 'cash', color: '#10B981', initialBalance: 120 },
];

// Altura precisa da StatusBar no Android
const ANDROID_STATUS_BAR_HEIGHT = StatusBar.currentHeight || 24;

export default function App() {
  const [showBalance, setShowBalance] = useState(true);
  const [modalTxVisible, setModalTxVisible] = useState(false);
  const [modalAccountsVisible, setModalAccountsVisible] = useState(false);
  const [modalNewAccountVisible, setModalNewAccountVisible] = useState(false);

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Formulário Transação
  const [txDescription, setTxDescription] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txCategory, setTxCategory] = useState('Alimentação');
  const [txAccountId, setTxAccountId] = useState('1');
  const [txInstallments, setTxInstallments] = useState('1');

  // Formulário Conta
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<'checking' | 'credit' | 'cash'>('checking');
  const [accLimit, setAccLimit] = useState('');
  const [accColor, setAccColor] = useState('#3B82F6');

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      const storedAcc = await AsyncStorage.getItem(STORAGE_KEY_ACCOUNTS);
      let activeAccounts = DEFAULT_ACCOUNTS;
      if (storedAcc) {
        activeAccounts = JSON.parse(storedAcc);
      } else {
        await AsyncStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(DEFAULT_ACCOUNTS));
      }
      setAccounts(activeAccounts);
      if (activeAccounts.length > 0) {
        setTxAccountId(activeAccounts[0].id);
      }

      const storedTx = await AsyncStorage.getItem(STORAGE_KEY_TX);
      if (storedTx) {
        setTransactions(JSON.parse(storedTx));
      } else {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');

        const initialTx: Transaction[] = [
          {
            id: '1',
            description: 'Salário',
            amount: 4500.0,
            type: 'income',
            category: 'Trabalho',
            accountId: '1',
            date: `${year}-${month}-05`,
            status: 'paid',
            icon: 'cash-outline',
          },
          {
            id: '2',
            description: 'Supermercado',
            amount: 420.5,
            type: 'expense',
            category: 'Alimentação',
            accountId: '2',
            date: `${year}-${month}-10`,
            status: 'paid',
            icon: 'cart-outline',
          },
        ];
        setTransactions(initialTx);
        await AsyncStorage.setItem(STORAGE_KEY_TX, JSON.stringify(initialTx));
      }
    } catch (e) {
      console.error('Erro ao carregar dados:', e);
    }
  };

  const saveTransactions = async (data: Transaction[]) => {
    setTransactions(data);
    await AsyncStorage.setItem(STORAGE_KEY_TX, JSON.stringify(data));
  };

  const saveAccounts = async (data: AccountItem[]) => {
    setAccounts(data);
    await AsyncStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(data));
  };

  const handlePreviousMonth = () => {
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const getFormattedMonthYear = () => {
    return `${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`;
  };

  const filteredTransactions = transactions.filter((t) => {
    const txDate = new Date(t.date + 'T00:00:00');
    return (
      txDate.getMonth() === selectedDate.getMonth() &&
      txDate.getFullYear() === selectedDate.getFullYear()
    );
  });

  const totalIncome = filteredTransactions
    .filter((t) => t.type === 'income')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalExpense = filteredTransactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalBalance = totalIncome - totalExpense;

  const calculateAccountBalance = (acc: AccountItem) => {
    const accTx = transactions.filter((t) => t.accountId === acc.id);
    const income = accTx.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const expense = accTx.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    return acc.initialBalance + income - expense;
  };

  const selectedAccountInForm = accounts.find((a) => a.id === txAccountId);

  const handleAddTransaction = async () => {
    if (!txDescription.trim() || !txAmount.trim()) {
      Alert.alert('Atenção', 'Informe a descrição e o valor.');
      return;
    }

    const totalVal = parseFloat(txAmount.replace(',', '.'));
    if (isNaN(totalVal) || totalVal <= 0) {
      Alert.alert('Valor inválido', 'Digite um valor numérico correto.');
      return;
    }

    const parsedInstallments = parseInt(txInstallments, 10) || 1;
    const isCredit = selectedAccountInForm?.type === 'credit' && txType === 'expense';
    const numInstallments = isCredit && parsedInstallments > 1 ? parsedInstallments : 1;

    const installmentAmount = parseFloat((totalVal / numInstallments).toFixed(2));
    const newTxList: Transaction[] = [];
    const groupId = numInstallments > 1 ? `group_${Date.now()}` : undefined;

    const baseYear = selectedDate.getFullYear();
    const baseMonth = selectedDate.getMonth();
    const baseDay = new Date().getDate();

    for (let i = 0; i < numInstallments; i++) {
      const targetDate = new Date(baseYear, baseMonth + i, baseDay);
      const y = targetDate.getFullYear();
      const m = String(targetDate.getMonth() + 1).padStart(2, '0');
      const d = String(targetDate.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;

      const desc = numInstallments > 1
        ? `${txDescription.trim()} (${i + 1}/${numInstallments})`
        : txDescription.trim();

      newTxList.push({
        id: `${Date.now()}_${i}`,
        description: desc,
        amount: installmentAmount,
        type: txType,
        category: txCategory.trim() || 'Outros',
        accountId: txAccountId,
        date: dateStr,
        status: 'paid',
        icon: txType === 'income' ? 'trending-up-outline' : 'trending-down-outline',
        installmentGroupId: groupId,
        installmentNumber: i + 1,
        totalInstallments: numInstallments,
      });
    }

    await saveTransactions([...newTxList, ...transactions]);
    setTxDescription('');
    setTxAmount('');
    setTxInstallments('1');
    setTxCategory('Alimentação');
    setModalTxVisible(false);
  };

  const handleDeleteTransaction = (tx: Transaction) => {
    if (tx.installmentGroupId) {
      Alert.alert(
        'Excluir Parcelamento',
        'Esta transação faz parte de uma compra parcelada. O que deseja excluir?',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Apenas Esta Parcela',
            style: 'destructive',
            onPress: async () => {
              const updated = transactions.filter((t) => t.id !== tx.id);
              await saveTransactions(updated);
            },
          },
          {
            text: 'Todas as Parcelas',
            style: 'destructive',
            onPress: async () => {
              const updated = transactions.filter((t) => t.installmentGroupId !== tx.installmentGroupId);
              await saveTransactions(updated);
            },
          },
        ]
      );
    } else {
      Alert.alert('Excluir Lançamento', 'Deseja realmente remover esta transação?', [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const updated = transactions.filter((t) => t.id !== tx.id);
            await saveTransactions(updated);
          },
        },
      ]);
    }
  };

  const handleAddAccount = async () => {
    if (!accName.trim()) {
      Alert.alert('Atenção', 'Informe o nome da conta ou cartão.');
      return;
    }

    const newAcc: AccountItem = {
      id: Date.now().toString(),
      name: accName.trim(),
      type: accType,
      color: accColor,
      initialBalance: 0,
      limit: accType === 'credit' ? parseFloat(accLimit.replace(',', '.')) || 0 : undefined,
    };

    const updated = [...accounts, newAcc];
    await saveAccounts(updated);

    setAccName('');
    setAccLimit('');
    setModalNewAccountVisible(false);
  };

  const handleDeleteAccount = (accId: string) => {
    Alert.alert('Excluir Conta', 'Deseja excluir esta conta? Os lançamentos permanecerão no histórico.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          const updated = accounts.filter((a) => a.id !== accId);
          await saveAccounts(updated);
        },
      },
    ]);
  };

  const formatCurrency = (val: number) => {
    return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const formatDateDisplay = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}`;
    }
    return dateStr;
  };

  const getAccountName = (id: string) => {
    const found = accounts.find((a) => a.id === id);
    return found ? found.name : 'Conta Padrão';
  };

  return (
    <View style={styles.container}>
      {/* StatusBar configurada para não ser translúcida */}
      <StatusBar barStyle="light-content" backgroundColor="#0B132B" translucent={false} />

      {/* TOP BAR COM PADDING FIXO DE SEGURANÇA PARA A CÂMERA CENTRAL */}
      <View style={styles.topBar}>
        <View style={styles.monthSelector}>
          <TouchableOpacity onPress={handlePreviousMonth} style={styles.arrowButton}>
            <Ionicons name="chevron-back" size={22} color="#6FFFE9" />
          </TouchableOpacity>
          <Text style={styles.monthText}>{getFormattedMonthYear()}</Text>
          <TouchableOpacity onPress={handleNextMonth} style={styles.arrowButton}>
            <Ionicons name="chevron-forward" size={22} color="#6FFFE9" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => setShowBalance(!showBalance)}>
          <Ionicons
            name={showBalance ? 'eye-outline' : 'eye-off-outline'}
            size={22}
            color="#A5B4FC"
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* CARD PRINCIPAL */}
        <View style={styles.mainCard}>
          <Text style={styles.mainCardLabel}>Saldo de {MONTH_NAMES[selectedDate.getMonth()]}</Text>
          <Text
            style={[
              styles.mainCardValue,
              { color: totalBalance >= 0 ? '#10B981' : '#EF4444' },
            ]}
          >
            {showBalance ? formatCurrency(totalBalance) : 'R$ ••••••'}
          </Text>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCol}>
              <View style={styles.summaryBadgeIncome}>
                <Ionicons name="arrow-down" size={14} color="#10B981" />
                <Text style={styles.badgeTextIncome}>Receitas</Text>
              </View>
              <Text style={styles.incomeNumber}>
                {showBalance ? formatCurrency(totalIncome) : 'R$ •••'}
              </Text>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryCol}>
              <View style={styles.summaryBadgeExpense}>
                <Ionicons name="arrow-up" size={14} color="#EF4444" />
                <Text style={styles.badgeTextExpense}>Despesas</Text>
              </View>
              <Text style={styles.expenseNumber}>
                {showBalance ? formatCurrency(totalExpense) : 'R$ •••'}
              </Text>
            </View>
          </View>
        </View>

        {/* CONTAS E CARTÕES */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Contas e Cartões</Text>
          <TouchableOpacity onPress={() => setModalAccountsVisible(true)}>
            <Text style={styles.linkText}>Gerenciar</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cardsScroll}>
          {accounts.map((acc) => {
            const currentBal = calculateAccountBalance(acc);
            return (
              <View key={acc.id} style={[styles.miniWalletCard, { borderLeftColor: acc.color }]}>
                <Ionicons
                  name={acc.type === 'credit' ? 'card-outline' : acc.type === 'cash' ? 'cash-outline' : 'wallet-outline'}
                  size={20}
                  color={acc.color}
                />
                <Text style={styles.walletName} numberOfLines={1}>{acc.name}</Text>
                <Text style={styles.walletBalance}>
                  {showBalance ? formatCurrency(currentBal) : 'R$ •••'}
                </Text>
                {acc.type === 'credit' && acc.limit ? (
                  <Text style={styles.walletLimit}>Limite: {formatCurrency(acc.limit)}</Text>
                ) : null}
              </View>
            );
          })}
        </ScrollView>

        {/* LISTAGEM DE LANÇAMENTOS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Lançamentos ({MONTH_NAMES[selectedDate.getMonth()]})</Text>
          <Text style={styles.counterText}>{filteredTransactions.length} registros</Text>
        </View>

        {filteredTransactions.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={44} color="#94A3B8" />
            <Text style={styles.emptyStateTitle}>Nenhum registro neste mês</Text>
            <Text style={styles.emptyStateSub}>Clique no botão + abaixo para cadastrar</Text>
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
                        item.type === 'income' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={item.type === 'income' ? '#10B981' : '#EF4444'}
                  />
                </View>
                <View>
                  <Text style={styles.txTitle}>{item.description}</Text>
                  <Text style={styles.txSub}>
                    {item.category} • {getAccountName(item.accountId)} • {formatDateDisplay(item.date)}
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.txValue,
                  { color: item.type === 'income' ? '#10B981' : '#1E293B' },
                ]}
              >
                {item.type === 'income' ? '+' : '-'} {formatCurrency(item.amount)}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* BOTÃO FLUTUANTE COM POSIÇÃO ELEVADA (LIVRE DA BARRA DE NAVEGAÇÃO DO POCO) */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={() => setModalTxVisible(true)}
      >
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </TouchableOpacity>

      {/* MODAL: GERENCIAR CONTAS */}
      <Modal visible={modalAccountsVisible} animationType="slide" transparent={true}>
        <View style={styles.modalBg}>
          <View style={[styles.modalBody, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Minhas Contas e Cartões</Text>
              <TouchableOpacity onPress={() => setModalAccountsVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
              {accounts.map((acc) => (
                <View key={acc.id} style={styles.accountManageItem}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.colorDot, { backgroundColor: acc.color }]} />
                    <View>
                      <Text style={styles.accountManageName}>{acc.name}</Text>
                      <Text style={styles.accountManageType}>
                        {acc.type === 'checking' ? 'Conta Corrente' : acc.type === 'credit' ? 'Cartão de Crédito' : 'Carteira Física'}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteAccount(acc.id)}>
                    <Ionicons name="trash-outline" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={styles.addNewAccountBtn}
              onPress={() => setModalNewAccountVisible(true)}
            >
              <Ionicons name="add-circle-outline" size={20} color="#3B82F6" />
              <Text style={styles.addNewAccountText}>Cadastrar Nova Conta / Cartão</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: NOVA CONTA */}
      <Modal visible={modalNewAccountVisible} animationType="fade" transparent={true}>
        <View style={styles.modalBg}>
          <View style={styles.modalBody}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nova Conta / Cartão</Text>
              <TouchableOpacity onPress={() => setModalNewAccountVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Tipo</Text>
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                style={[styles.segmentBtn, accType === 'checking' && styles.segmentBtnChecking]}
                onPress={() => { setAccType('checking'); setAccColor('#3B82F6'); }}
              >
                <Text style={[styles.segmentText, accType === 'checking' && styles.segmentTextActive]}>Conta</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segmentBtn, accType === 'credit' && styles.segmentBtnCredit]}
                onPress={() => { setAccType('credit'); setAccColor('#8B5CF6'); }}
              >
                <Text style={[styles.segmentText, accType === 'credit' && styles.segmentTextActive]}>Cartão</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segmentBtn, accType === 'cash' && styles.segmentBtnCash]}
                onPress={() => { setAccType('cash'); setAccColor('#10B981'); }}
              >
                <Text style={[styles.segmentText, accType === 'cash' && styles.segmentTextActive]}>Carteira</Text>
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

            {accType === 'credit' && (
              <>
                <Text style={styles.fieldLabel}>Limite Total do Cartão (R$)</Text>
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

            <TouchableOpacity style={styles.saveSubmitBtn} onPress={handleAddAccount}>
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
                style={[styles.segmentBtn, txType === 'expense' && styles.segmentBtnExpense]}
                onPress={() => setTxType('expense')}
              >
                <Text style={[styles.segmentText, txType === 'expense' && styles.segmentTextActive]}>Despesa</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segmentBtn, txType === 'income' && styles.segmentBtnIncome]}
                onPress={() => setTxType('income')}
              >
                <Text style={[styles.segmentText, txType === 'income' && styles.segmentTextActive]}>Receita</Text>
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

            <View style={{ flexDirection: 'row', gap: 12 }}>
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

              {selectedAccountInForm?.type === 'credit' && txType === 'expense' && (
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

            {selectedAccountInForm?.type === 'credit' &&
              txType === 'expense' &&
              parseInt(txInstallments, 10) > 1 &&
              parseFloat(txAmount.replace(',', '.')) > 0 && (
                <View style={styles.installmentPreview}>
                  <Ionicons name="information-circle-outline" size={16} color="#8B5CF6" />
                  <Text style={styles.installmentPreviewText}>
                    {txInstallments}x de {formatCurrency(parseFloat(txAmount.replace(',', '.')) / parseInt(txInstallments, 10))} por mês
                  </Text>
                </View>
            )}

            <Text style={styles.fieldLabel}>Categoria</Text>
            <TextInput
              style={styles.inputField}
              placeholder="Ex: Eletrônicos, Alimentação, Saúde"
              placeholderTextColor="#94A3B8"
              value={txCategory}
              onChangeText={setTxCategory}
            />

            <Text style={styles.fieldLabel}>Selecionar Conta / Cartão</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              {accounts.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={[
                    styles.accountChip,
                    txAccountId === a.id && { backgroundColor: a.color, borderColor: a.color },
                  ]}
                  onPress={() => setTxAccountId(a.id)}
                >
                  <Text
                    style={[
                      styles.accountChipText,
                      txAccountId === a.id && { color: '#FFFFFF', fontWeight: 'bold' },
                    ]}
                  >
                    {a.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity style={styles.saveSubmitBtn} onPress={handleAddTransaction}>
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
    backgroundColor: '#F1F5F9',
  },
  topBar: {
    backgroundColor: '#0B132B',
    paddingHorizontal: 20,
    // Espaçamento reforçado para empurrar os botões para baixo da câmera/notch do Android
    paddingTop: Platform.OS === 'android' ? ANDROID_STATUS_BAR_HEIGHT + 14 : 20,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  arrowButton: {
    padding: 6,
  },
  monthText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 17,
    minWidth: 140,
    textAlign: 'center',
  },
  scroll: {
    padding: 16,
    // Padding inferior generoso para a lista não sumir atrás da barra de navegação de 3 botões
    paddingBottom: 130,
  },
  mainCard: {
    backgroundColor: '#1C2541',
    borderRadius: 18,
    padding: 20,
    marginBottom: 20,
    elevation: 4,
  },
  mainCardLabel: {
    color: '#94A3B8',
    fontSize: 13,
  },
  mainCardValue: {
    fontSize: 30,
    fontWeight: 'bold',
    marginVertical: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    backgroundColor: '#0B132B',
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    alignItems: 'center',
  },
  summaryCol: {
    flex: 1,
  },
  summaryBadgeIncome: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeTextIncome: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '600',
  },
  incomeNumber: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: 'bold',
    marginTop: 2,
  },
  summaryBadgeExpense: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeTextExpense: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  expenseNumber: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: 'bold',
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#334155',
    marginHorizontal: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  linkText: {
    color: '#3B82F6',
    fontWeight: '600',
    fontSize: 13,
  },
  counterText: {
    color: '#64748B',
    fontSize: 12,
  },
  cardsScroll: {
    marginBottom: 20,
  },
  miniWalletCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginRight: 10,
    width: 150,
    borderLeftWidth: 4,
    elevation: 2,
  },
  walletName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginTop: 6,
  },
  walletBalance: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0F172A',
    marginTop: 2,
  },
  walletLimit: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  txRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 1,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  txIconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  txTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  txSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  txValue: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyStateTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#475569',
    marginTop: 10,
  },
  emptyStateSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
  },
  // BOTÃO FLUTUANTE COM ELEVAÇÃO SEGURA ACIMA DA BARRA DE 3 BOTÕES DO ANDROID
  fab: {
    position: 'absolute',
    right: 20,
    bottom: Platform.OS === 'android' ? 64 : 30,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#059669',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalBody: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === 'android' ? 44 : 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentBtnExpense: {
    backgroundColor: '#EF4444',
  },
  segmentBtnIncome: {
    backgroundColor: '#10B981',
  },
  segmentBtnChecking: {
    backgroundColor: '#3B82F6',
  },
  segmentBtnCredit: {
    backgroundColor: '#8B5CF6',
  },
  segmentBtnCash: {
    backgroundColor: '#10B981',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 4,
  },
  inputField: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 12,
  },
  installmentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F3FF',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  installmentPreviewText: {
    color: '#8B5CF6',
    fontSize: 13,
    fontWeight: '600',
  },
  saveSubmitBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  saveSubmitText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  accountManageItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  accountManageName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  accountManageType: {
    fontSize: 12,
    color: '#94A3B8',
  },
  addNewAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
  },
  addNewAccountText: {
    color: '#3B82F6',
    fontWeight: 'bold',
    fontSize: 14,
  },
  accountChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  accountChipText: {
    fontSize: 13,
    color: '#475569',
  },
});