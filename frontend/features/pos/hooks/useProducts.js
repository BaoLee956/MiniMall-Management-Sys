'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useApiData, useAsync } from '@/lib/useAsync';

// Ô tìm kiếm (debounce 300ms), lọc danh mục và danh sách sản phẩm kèm tồn kho.
export function useProducts() {
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  // Danh mục tải nền, lỗi thì im lặng.
  const { data: categories } = useApiData('/categories', { initialData: [] });

  const {
    data: products,
    loading: loadingProducts,
    reload: fetchProducts,
  } = useAsync(
    async (signal) => {
      try {
        const result = await apiRequest('/products', {
          query: { includeStock: 'true', search: debouncedSearch.trim(), categoryId: selectedCategory },
          signal,
        });
        return result.data;
      } catch (error) {
        if (!error?.sessionExpired && error?.name !== 'AbortError') {
          console.error('Lỗi khi tải sản phẩm:', error);
        }
        throw error;
      }
    },
    [debouncedSearch, selectedCategory],
    { initialData: [] }
  );

  return {
    searchText,
    setSearchText,
    selectedCategory,
    setSelectedCategory,
    categories,
    products,
    loadingProducts,
    fetchProducts,
  };
}
