import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, Filter, CreditCard as Edit, UserX, Trash2, Download, Users, UserPlus } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { LocationPicker } from '@/components/LocationPicker';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { supabase } from '@/lib/supabase';
import { User } from '@/types/database';

interface CustomerStats {
  total: number;
  active: number;
  inactive: number;
  recent_signups: number;
}

export default function CustomersScreen() {
  const { user } = useAuth();
  const [customers, setCustomers] = useState<User[]>([]);
  const [stats, setStats] = useState<CustomerStats>({
    total: 0,
    active: 0,
    inactive: 0,
    recent_signups: 0,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<string>();
  const [selectedState, setSelectedState] = useState<string>();
  const [selectedCity, setSelectedCity] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState<User | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);

  // Redirect if not admin
  if (user?.role !== 'admin') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.accessDenied}>
          <UserX size={48} color="#ef4444" />
          <Text style={styles.accessDeniedTitle}>Access Denied</Text>
          <Text style={styles.accessDeniedText}>
            You don't have permission to view this page.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  useEffect(() => {
    fetchCustomers();
    fetchStats();
  }, [selectedCountry, selectedState, selectedCity]);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('users')
        .select('*')
        .eq('role', 'customer');

      // In a real implementation, you'd have location fields in the users table
      // For now, we'll just fetch all customers

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      console.error('Error fetching customers:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const { data: allCustomers, error } = await supabase
        .from('users')
        .select('*')
        .eq('role', 'customer');

      if (error) throw error;

      const total = allCustomers?.length || 0;
      const active = allCustomers?.filter(c => c.status === 'active').length || 0;
      const inactive = total - active;

      // Recent signups (last 7 days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const recent_signups = allCustomers?.filter(c => 
        new Date(c.created_at) > sevenDaysAgo
      ).length || 0;

      setStats({ total, active, inactive, recent_signups });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleCustomerStatus = async (customerId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    const action = newStatus === 'active' ? 'reactivate' : 'deactivate';

    Alert.alert(
      `${action.charAt(0).toUpperCase() + action.slice(1)} Customer`,
      `Are you sure you want to ${action} this customer?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action.charAt(0).toUpperCase() + action.slice(1),
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('users')
                .update({ status: newStatus })
                .eq('id', customerId);

              if (error) throw error;

              setCustomers(customers.map(c => 
                c.id === customerId ? { ...c, status: newStatus } : c
              ));
              
              Alert.alert('Success', `Customer ${action}d successfully`);
              fetchStats(); // Refresh stats
            } catch (error) {
              Alert.alert('Error', `Failed to ${action} customer`);
              console.error(`Error ${action}ing customer:`, error);
            }
          },
        },
      ]
    );
  };

  const deleteCustomer = async (customerId: string, customerName: string) => {
    Alert.alert(
      'Delete Customer',
      `Are you sure you want to permanently delete ${customerName}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('users')
                .delete()
                .eq('id', customerId);

              if (error) throw error;

              setCustomers(customers.filter(c => c.id !== customerId));
              Alert.alert('Success', 'Customer deleted successfully');
              fetchStats(); // Refresh stats
            } catch (error) {
              Alert.alert('Error', 'Failed to delete customer');
              console.error('Error deleting customer:', error);
            }
          },
        },
      ]
    );
  };

  const exportData = () => {
    // In a real app, this would generate and download a CSV/JSON file
    Alert.alert(
      'Export Data',
      'Customer data export functionality would be implemented here.',
      [{ text: 'OK' }]
    );
  };

  const handleEditCustomer = (customer: User) => {
    setSelectedCustomer(customer);
    setShowEditModal(true);
  };

  const updateCustomer = async () => {
    if (!selectedCustomer) return;

    try {
      const { error } = await supabase
        .from('users')
        .update({
          name: selectedCustomer.name,
          email: selectedCustomer.email,
        })
        .eq('id', selectedCustomer.id);

      if (error) throw error;

      setCustomers(customers.map(c => 
        c.id === selectedCustomer.id ? selectedCustomer : c
      ));

      setShowEditModal(false);
      setSelectedCustomer(null);
      Alert.alert('Success', 'Customer updated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to update customer');
      console.error('Error updating customer:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Customer Management</Text>
        <TouchableOpacity style={styles.exportButton} onPress={exportData}>
          <Download size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Stats Cards */}
        <View style={styles.statsGrid}>
          <Card style={styles.statCard}>
            <Users size={24} color="#000" />
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total Customers</Text>
          </Card>
          
          <Card style={styles.statCard}>
            <UserPlus size={24} color="#10b981" />
            <Text style={[styles.statNumber, { color: '#10b981' }]}>{stats.active}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </Card>
          
          <Card style={styles.statCard}>
            <UserX size={24} color="#ef4444" />
            <Text style={[styles.statNumber, { color: '#ef4444' }]}>{stats.inactive}</Text>
            <Text style={styles.statLabel}>Inactive</Text>
          </Card>
          
          <Card style={styles.statCard}>
            <UserPlus size={24} color="#3b82f6" />
            <Text style={[styles.statNumber, { color: '#3b82f6' }]}>{stats.recent_signups}</Text>
            <Text style={styles.statLabel}>Recent (7d)</Text>
          </Card>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Search size={20} color="#9ca3af" style={styles.searchIcon} />
            <Input
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search customers..."
              containerStyle={styles.searchInput}
            />
          </View>
        </View>

        {/* Location Filter */}
        <LocationPicker
          selectedCountry={selectedCountry}
          selectedState={selectedState}
          selectedCity={selectedCity}
          onSelectionChange={(country, state, city) => {
            setSelectedCountry(country);
            setSelectedState(state);
            setSelectedCity(city);
          }}
        />

        {/* Customers List */}
        <View style={styles.customersList}>
          {filteredCustomers.map((customer) => (
            <Card key={customer.id} style={styles.customerCard}>
              <View style={styles.customerHeader}>
                <View style={styles.customerInfo}>
                  <Text style={styles.customerName}>{customer.name}</Text>
                  <Text style={styles.customerEmail}>{customer.email}</Text>
                  <View style={styles.customerMeta}>
                    <Text style={styles.customerDate}>
                      Joined {new Date(customer.created_at).toLocaleDateString()}
                    </Text>
                    <View style={[
                      styles.statusBadge,
                      customer.status === 'active' ? styles.activeBadge : styles.inactiveBadge
                    ]}>
                      <Text style={[
                        styles.statusText,
                        customer.status === 'active' ? styles.activeText : styles.inactiveText
                      ]}>
                        {customer.status}
                      </Text>
                    </View>
                  </View>
                </View>
                
                <View style={styles.customerActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleEditCustomer(customer)}
                  >
                    <Edit size={18} color="#6b7280" />
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => toggleCustomerStatus(customer.id, customer.status)}
                  >
                    <UserX size={18} color={customer.status === 'active' ? '#ef4444' : '#10b981'} />
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => deleteCustomer(customer.id, customer.name)}
                  >
                    <Trash2 size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))}

          {filteredCustomers.length === 0 && !loading && (
            <Card style={styles.emptyCard}>
              <Users size={48} color="#d1d5db" />
              <Text style={styles.emptyTitle}>No Customers Found</Text>
              <Text style={styles.emptyText}>
                No customers match your current search and filter criteria.
              </Text>
            </Card>
          )}
        </View>
      </ScrollView>

      {/* Edit Customer Modal */}
      <Modal visible={showEditModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Customer</Text>
            <TouchableOpacity onPress={() => setShowEditModal(false)}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.modalContent}>
            <Input
              label="Name"
              value={selectedCustomer?.name || ''}
              onChangeText={(text) => 
                setSelectedCustomer(prev => prev ? { ...prev, name: text } : null)
              }
            />

            <Input
              label="Email"
              value={selectedCustomer?.email || ''}
              onChangeText={(text) => 
                setSelectedCustomer(prev => prev ? { ...prev, email: text } : null)
              }
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Button
              title="Update Customer"
              onPress={updateCustomer}
              size="lg"
              style={styles.updateButton}
            />
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  exportButton: {
    backgroundColor: '#000',
    borderRadius: 20,
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 24,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
    padding: 20,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
    textAlign: 'center',
  },
  searchContainer: {
    marginBottom: 16,
  },
  searchInputContainer: {
    position: 'relative',
  },
  searchIcon: {
    position: 'absolute',
    left: 16,
    top: 20,
    zIndex: 1,
  },
  searchInput: {
    marginBottom: 0,
  },
  customersList: {
    gap: 16,
  },
  customerCard: {
    padding: 16,
  },
  customerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  customerInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  customerEmail: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  customerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  customerDate: {
    fontSize: 12,
    color: '#9ca3af',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  activeBadge: {
    backgroundColor: '#dcfce7',
  },
  inactiveBadge: {
    backgroundColor: '#fee2e2',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  activeText: {
    color: '#16a34a',
  },
  inactiveText: {
    color: '#dc2626',
  },
  customerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: '#f9fafb',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 20,
  },
  accessDenied: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  accessDeniedTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ef4444',
    marginTop: 16,
    marginBottom: 8,
  },
  accessDeniedText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  cancelButton: {
    fontSize: 16,
    color: '#6b7280',
  },
  modalContent: {
    flex: 1,
    padding: 24,
  },
  updateButton: {
    marginTop: 24,
  },
});