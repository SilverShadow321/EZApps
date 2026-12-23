package org.fdroid.ui.lists

import app.cash.molecule.RecompositionMode
import app.cash.molecule.moleculeFlow
import app.cash.turbine.test
import io.mockk.every
import io.mockk.mockk
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.runTest
import org.fdroid.database.AppListSortOrder
import org.fdroid.ui.repositories.RepositoryItem
import org.fdroid.ui.categories.CategoryItem
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Actual model composition, deliberately without Android UI CompositionLocal providers. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], manifest = Config.NONE)
class AppListPresenterTest {
  private val apps = listOf(
    AppListItem(1, "example.zulu", "Zulu", "third", 30, false, false, categoryIds = setOf("System")),
    AppListItem(1, "example.alpha", "alpha", "first", 20, false, true, categoryIds = setOf("Utilities")),
    AppListItem(1, "example.middle", "Middle", "second", 10, true, true, categoryIds = setOf("Utilities")),
  )

  private fun model(
    type: AppListType = AppListType.All("All"),
    items: List<AppListItem>? = apps,
    query: String = "",
    compatible: Boolean = false,
    categories: Set<String> = emptySet(),
    sort: AppListSortOrder = AppListSortOrder.NAME,
    repositories: MutableStateFlow<List<RepositoryItem>> = MutableStateFlow(emptyList()),
  ): kotlinx.coroutines.flow.Flow<AppListModel> {
    val itemsFlow = MutableStateFlow(items)
    val sortFlow = MutableStateFlow(sort)
    val compatibleFlow = MutableStateFlow(compatible)
    val categoryFlow = MutableStateFlow(categories)
    val queryFlow = MutableStateFlow(query)
    val categoryItems = MutableStateFlow<List<CategoryItem>>(emptyList())
    val antiItems = MutableStateFlow<List<AntiFeatureItem>>(emptyList())
    val antiIds = MutableStateFlow<Set<String>>(emptySet())
    val repoIds = MutableStateFlow<Set<Long>>(emptySet())
    return moleculeFlow(RecompositionMode.Immediate) {
      AppListPresenter(
        type = type, appsFlow = itemsFlow, sortByFlow = sortFlow,
        filterIncompatibleFlow = compatibleFlow, categoriesFlow = categoryItems,
        antiFeaturesFlow = antiItems, filteredCategoryIdsFlow = categoryFlow,
        notSelectedAntiFeatureIdsFlow = antiIds, repositoriesFlow = repositories,
        filteredRepositoryIdsFlow = repoIds, searchQueryFlow = queryFlow,
      )
    }
  }

  private fun check(type: AppListType) = runTest {
    model(type).test {
      var next = awaitItem()
      while (next.apps == null) next = awaitItem()
      assertEquals(listOf("alpha", "Middle", "Zulu"), next.apps!!.map { it.name })
      cancelAndIgnoreRemainingEvents()
    }
  }

  @Test fun allRoute() = check(AppListType.All("All"))
  @Test fun newRoute() = check(AppListType.New("New"))
  @Test fun updatedRoute() = check(AppListType.RecentlyUpdated("Updated"))
  @Test fun popularRoute() = check(AppListType.MostDownloaded("Popular"))
  @Test fun categoryRoute() = check(AppListType.Category("Utilities", "Utilities"))
  @Test fun repositoryRoute() = check(AppListType.Repository("Repository", 1))
  @Test fun authorRoute() = check(AppListType.Author("Author", "Example"))

  @Test fun lateRepositoryMetadataRefreshesFilterOptions() = runTest {
    val first = mockk<RepositoryItem>()
    val second = mockk<RepositoryItem>()
    every { first.repoId } returns 1
    every { second.repoId } returns 2
    val repositories = MutableStateFlow<List<RepositoryItem>>(emptyList())
    model(items = listOf(apps[0], apps[1].copy(repoId = 2)), repositories = repositories).test {
      var next = awaitItem()
      while (next.apps == null) next = awaitItem()
      assertEquals(emptyList(), next.repositories)
      repositories.value = listOf(first, second)
      assertEquals(listOf(first, second), awaitItem().repositories)
      cancelAndIgnoreRemainingEvents()
    }
  }

  @Test fun loadingWithoutUiLocals() = runTest {
    model(items = null).test { assertNull(awaitItem().apps); cancelAndIgnoreRemainingEvents() }
  }

  @Test fun emptyWithoutUiLocals() = runTest {
    model(items = emptyList()).test {
      var next = awaitItem()
      while (next.apps == null) next = awaitItem()
      assertEquals(emptyList(), next.apps)
      cancelAndIgnoreRemainingEvents()
    }
  }

  @Test fun queryAndCategoryAndCompatibilityFilters() = runTest {
    model(query = "alpha", compatible = true, categories = setOf("Utilities")).test {
      var next = awaitItem()
      while (next.apps == null) next = awaitItem()
      assertEquals(listOf("alpha"), next.apps!!.map { it.name })
      cancelAndIgnoreRemainingEvents()
    }
  }
}
