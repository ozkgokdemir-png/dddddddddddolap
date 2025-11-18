
export interface Recipe {
  recipeName: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  prepTime: string;
  calories: number;
  ingredients: { name: string; amount: string; }[];
  instructions: string[];
}

export type AppState = 'home' | 'loading' | 'confirmIngredients' | 'results' | 'cooking';