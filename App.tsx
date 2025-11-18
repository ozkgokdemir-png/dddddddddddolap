import React, { useState, useMemo } from 'react';
import type { Recipe, AppState } from './types';
import { analyzeImageForIngredients, generateRecipes } from './services/geminiService';
import { fileToBase64 } from './utils';
import Header from './components/Header';
import ImageUploader from './components/ImageUploader';
import Spinner from './components/Spinner';
import FilterSidebar from './components/FilterSidebar';
import RecipeList from './components/RecipeList';
import CookingView from './components/CookingView';
import ShoppingList from './components/ShoppingList';
import IngredientConfirmation from './components/IngredientConfirmation';
import { ListIcon, ChefHatIcon } from './components/icons/AppIcons';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>('home');
  const [error, setError] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');

  const [identifiedIngredients, setIdentifiedIngredients] = useState<string[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);

  const [dietaryFilters, setDietaryFilters] = useState<string[]>([]);
  const [shoppingList, setShoppingList] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'recipes' | 'shoppingList'>('recipes');
  
  const handleImageUpload = async (file: File) => {
    setAppState('loading');
    setError(null);
    setImageFile(file);

    const previewUrl = URL.createObjectURL(file);
    setImagePreviewUrl(previewUrl);

    try {
      const base64Image = await fileToBase64(file);
      const ingredients = await analyzeImageForIngredients(base64Image, file.type);
      
      if (ingredients.length === 0) {
        setError("Hiçbir malzeme tespit edilemedi. Lütfen daha net bir fotoğraf deneyin.");
        setAppState('home');
        setImageFile(null);
        URL.revokeObjectURL(previewUrl);
        setImagePreviewUrl('');
        return;
      }
      setIdentifiedIngredients(ingredients);
      setAppState('confirmIngredients');

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu.');
      setAppState('home');
      setImageFile(null);
      URL.revokeObjectURL(previewUrl);
      setImagePreviewUrl('');
    }
  };

  const handleConfirmIngredientsAndGenerateRecipes = async (finalIngredients: string[]) => {
    setIdentifiedIngredients(finalIngredients);
    setAppState('loading');
    setError(null);
    try {
        const suggestedRecipes = await generateRecipes(finalIngredients, dietaryFilters);
        setRecipes(suggestedRecipes);
        setAppState('results');
    } catch (err) {
        setError(err instanceof Error ? err.message : 'Tarifler oluşturulurken bir hata oluştu.');
        setAppState('confirmIngredients'); // Go back to confirmation on failure
    }
  };


  const handleFilterChange = async (newFilters: string[]) => {
    setDietaryFilters(newFilters);
    if (appState === 'results' && identifiedIngredients.length > 0) {
      setAppState('loading');
      setError(null);
      try {
        const suggestedRecipes = await generateRecipes(identifiedIngredients, newFilters);
        setRecipes(suggestedRecipes);
        setAppState('results');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An unknown error occurred.');
        setAppState('results'); // Go back to results even if filtering fails
      }
    }
  };

  const handleRecipeSelect = (recipe: Recipe) => {
    setSelectedRecipe(recipe);
    setAppState('cooking');
  };

  const handleBackToRecipes = () => {
    setSelectedRecipe(null);
    setAppState('results');
  };
  
  const handleAddToShoppingList = (item: string) => {
    if (!shoppingList.includes(item)) {
      setShoppingList(prev => [...prev, item]);
    }
  };

  const handleRemoveFromShoppingList = (itemToRemove: string) => {
    setShoppingList(prev => prev.filter(item => item !== itemToRemove));
  };

  const resetApp = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setAppState('home');
    setError(null);
    setImageFile(null);
    setImagePreviewUrl('');
    setIdentifiedIngredients([]);
    setRecipes([]);
    setSelectedRecipe(null);
    setDietaryFilters([]);
    setActiveTab('recipes');
  };

  const filteredRecipes = useMemo(() => {
    // This is a placeholder for client-side filtering if needed in future
    // For now, filtering is done via API call in handleFilterChange
    return recipes;
  }, [recipes]);

  const renderContent = () => {
    switch (appState) {
      case 'home':
        return <ImageUploader onImageUpload={handleImageUpload} error={error} />;
      case 'loading':
        return <Spinner message="Yapay zeka şefimizle görüşülüyor..." />;
      case 'confirmIngredients':
        return (
            <IngredientConfirmation
                initialIngredients={identifiedIngredients}
                imagePreviewUrl={imagePreviewUrl}
                onConfirm={handleConfirmIngredientsAndGenerateRecipes}
                onCancel={resetApp}
            />
        );
      case 'results':
        return (
          <div className="flex flex-col md:flex-row gap-8 w-full max-w-7xl mx-auto p-4 md:p-8">
            <FilterSidebar dietaryFilters={dietaryFilters} onFilterChange={handleFilterChange} />
            <main className="flex-1">
              <div className="flex items-center justify-between mb-6">
                 <h2 className="text-2xl md:text-3xl font-bold text-gray-800">Tarif Önerileri</h2>
                 <div className="flex items-center space-x-2 rounded-full bg-gray-200 p-1">
                    <button onClick={() => setActiveTab('recipes')} className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full transition-colors ${activeTab === 'recipes' ? 'bg-white text-green-700 shadow-md' : 'text-gray-600'}`}>
                        <ChefHatIcon /> Tarifler
                    </button>
                    <button onClick={() => setActiveTab('shoppingList')} className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full transition-colors ${activeTab === 'shoppingList' ? 'bg-white text-green-700 shadow-md' : 'text-gray-600'}`}>
                        <ListIcon /> Alışveriş Listesi ({shoppingList.length})
                    </button>
                 </div>
              </div>
              {activeTab === 'recipes' ? (
                <RecipeList recipes={filteredRecipes} onRecipeSelect={handleRecipeSelect} />
              ) : (
                <ShoppingList list={shoppingList} onRemoveItem={handleRemoveFromShoppingList} />
              )}
            </main>
          </div>
        );
      case 'cooking':
        return selectedRecipe && (
          <CookingView 
            recipe={selectedRecipe} 
            onBack={handleBackToRecipes}
            onAddToShoppingList={handleAddToShoppingList}
            ownedIngredients={identifiedIngredients}
            shoppingList={shoppingList}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Header onLogoClick={resetApp} showResetButton={appState !== 'home'}/>
      <div className="flex-grow flex items-center justify-center p-4">
        {renderContent()}
      </div>
    </div>
  );
};

export default App;